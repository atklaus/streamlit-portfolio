"""Check the built release, with no web services or production credentials."""

import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

from bs4 import BeautifulSoup
from fastapi.testclient import TestClient

from api.site import LEGACY, WEB, app

client = TestClient(app)
routes = json.loads((WEB / "src/content/routes.json").read_text())
origin = "https://databuilds.dev"


def test_every_streamlit_destination_and_trailing_slash():
    slugs = {path.stem.split("_", 1)[1] for path in Path("pages").glob("*.py")}
    assert slugs == set(LEGACY) | {"telemetry"}
    for old, new in LEGACY.items():
        for prefix in ("/", "/app/"):
            response = client.get(
                prefix + old + "/?source=prior", follow_redirects=False
            )
            assert response.status_code == 308
            root, _, fragment = new.partition("#")
            assert response.headers["location"] == root + "?source=prior" + (
                "#" + fragment if fragment else ""
            )
            html = client.get(root)
            assert html.status_code == 200
            if fragment:
                assert f'id="{fragment}"' in html.text
    for old in ("/app", "/app/", "/index.html"):
        assert client.get(old, follow_redirects=False).headers["location"] == "/"
    for url in routes:
        if url != "/":
            assert (
                client.get(url + "/", follow_redirects=False).headers["location"] == url
            )


def test_metadata_and_links():
    production = os.getenv("DATABUILDS_RELEASE") == "production"
    sitemap = ElementTree.fromstring(client.get("/sitemap.xml").content)
    assert {node.text for node in sitemap.findall(".//{*}loc")} == {
        origin + path for path in routes
    }
    robots = client.get("/robots.txt").text
    assert ("Allow: /" in robots) == production
    for path, (title, description) in routes.items():
        response = client.get(path)
        assert response.status_code == 200
        doc = BeautifulSoup(response.text, "html.parser")
        assert doc.title.text == title + " | DataBuilds"
        assert doc.select_one("link[rel=canonical]")["href"] == origin + path
        assert doc.select_one("meta[name=description]")["content"] == description
        assert doc.select_one('meta[property="og:url"]')["content"] == origin + path
        assert doc.select_one('meta[property="og:title"]')["content"] == doc.title.text
        assert doc.select_one('meta[property="og:description"]')["content"] == description
        assert doc.select_one('meta[property="og:image"]')["content"] == origin + "/og-image.png"
        assert doc.select_one('meta[name="twitter:card"]')["content"] == "summary_large_image"
        assert (
            "noindex" in doc.select_one("meta[name=robots]")["content"]
        ) != production
        assert bool(doc.select_one("meta[name=databuilds-events]")) == (
            production and os.getenv("DATABUILDS_EVENTS") == "enabled"
        )
        assert len(doc.select("h1")) == 1
        if path != "/":
            assert doc.select_one(".page-intro h1") is not None
        for link in doc.select("a[href]"):
            href = link["href"].split("#")[0].split("?")[0]
            assert "databuilds.dev/app" not in href
            if href.startswith("/"):
                assert href in routes or href == "/api/v1/wnba/paper"
        for tag in doc.select(
            "script[src],link[rel=stylesheet],link[rel=modulepreload],img[src^='/assets/']"
        ):
            asset = client.get(tag.get("src", tag.get("href")))
            assert (
                asset.status_code == 200
                and "immutable" in asset.headers["cache-control"]
            )
    for path in ["/favicon.ico", "/favicon.svg", "/og-image.png", "/book-draws.u16"]:
        assert client.head(path).status_code == 200


def test_fragment_destinations_and_route_preloads():
    documents = {
        path: BeautifulSoup(client.get(path).text, "html.parser") for path in routes
    }
    bundles = {}
    for path, doc in documents.items():
        ids = [node["id"] for node in doc.select("[id]")]
        assert len(set(ids)) == len(ids), path
        for link in doc.select("a[href]"):
            dest = urlsplit(link["href"])
            if not dest.scheme and not dest.netloc and dest.fragment:
                target = documents[dest.path or path].find(id=dest.fragment)
                assert target is not None, (path, link["href"])
        bundles[path] = {node["href"] for node in doc.select("link[rel=modulepreload]")}
    shared = bundles["/"]
    assert bundles["/work"] == bundles["/about"] == shared
    for path, files in bundles.items():
        if path not in ("/", "/about", "/work"):
            others = set().union(
                *(refs for route, refs in bundles.items() if path != route)
            )
            assert files - others, f"{path} needs its own preload"


def test_no_fallback_to_admin_storage_or_homepage():
    for path in [
        "/unknown",
        "/telemetry",
        "/app/telemetry",
        "/app/unknown",
        "/app/_stcore/health",
        "/WORK",
        "/admin",
        "/docs",
        "/openapi.json",
        "/projects/wnba_success/model/wnba_success_model.joblib",
    ]:
        response = client.get(path)
        assert response.status_code == 404
        assert "noindex" in response.text and "Page not found" in response.text
    assert client.get("/api/v1/admin").status_code == 404
    assert client.get("/api/v1/health").json()["status"] == "ok"
    response = client.post("/api/v1/cleaner/analyze", json=dict(sample="wos"))
    assert (
        response.status_code == 200 and response.headers["cache-control"] == "no-store"
    )
    assert response.json()["summary"]["documents"] == 4


def test_release_worker_loads_both_models_before_accepting_requests():
    from api.site import warmed_site
    from projects.landscape_img import service as landscape
    from projects.wnba_success import service as wnba

    with TestClient(warmed_site()) as release:
        assert wnba._cached_classifier.cache_info().currsize == 1
        assert landscape.runtime.cache_info().currsize == 1
        assert release.get("/api/v1/health").json()["status"] == "ok"
        fixture = json.loads(Path("api/tests/wnba_streamlit.json").read_text())[0]
        payload = {k: fixture[k] for k in ("college", "season", "player")}
        result = release.post(
            "/api/v1/wnba/predict", json=dict(payload, source="sample")
        ).json()
        assert result["label"] == fixture["label"]
        assert abs(result["probability"] - fixture["probability"]) < 1e-12
