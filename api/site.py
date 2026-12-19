"""Single-origin static release and API. Keep api.main independently testable."""

import json
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from api.main import app as api

WEB = Path(__file__).resolve().parents[1] / "web"
LEGACY = {
    "home": "/",
    "wnba_success": "/work/wnba-elite-impact",
    "landscape_img": "/work/landscape-intelligence",
    "data_platform": "/work/platform",
    "bibliometrix_reference_cleaner": "/work/reference-cleaner",
    "game_of_life": "/lab#life",
    "ellipses": "/lab#ellipses",
    "happy_prime": "/lab#happy-prime",
}
STATIC = {
    "robots.txt",
    "sitemap.xml",
    "og-image.png",
    "favicon.ico",
    "favicon.svg",
    "book-draws.u16",
}


def create_site(dist=WEB / "dist"):
    site = FastAPI(openapi_url=None, redirect_slashes=False)
    routes = json.loads((WEB / "src/content/routes.json").read_text())
    redirects = {
        "/app": "/",
        "/index.html": "/",
        "/work/databuilds-platform": "/work/platform",
    }
    for slug, target in LEGACY.items():
        for prefix in ("/", "/app/"):
            redirects[prefix + slug] = target

    @site.middleware("http")
    async def headers(request, call_next):
        response = await call_next(request)
        path = request.url.path
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if path.startswith("/assets/") and response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        else:
            response.headers["Cache-Control"] = "no-cache"
        return response

    site.mount("/assets", StaticFiles(directory=dist / "assets", check_dir=False))

    @site.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def public(path: str, request: Request):
        requested = "/" + path
        clean = requested.rstrip("/") or "/"
        target = redirects.get(clean)
        if clean in routes and requested != clean:
            target = clean
        if target:
            parts = urlsplit(target)
            return RedirectResponse(
                urlunsplit(("", "", parts.path, request.url.query, parts.fragment)), 308
            )
        if requested in routes:
            return FileResponse(dist / path / "index.html")
        if path in STATIC:
            return FileResponse(dist / path)
        return FileResponse(
            dist / "404.html", status_code=404, headers={"X-Robots-Tag": "noindex"}
        )

    async def dispatch(scope, receive, send):
        path = scope.get("path", "")
        if path.startswith("/api/"):

            async def no_store(message):
                if message["type"] == "http.response.start":
                    message["headers"].append((b"cache-control", b"no-store"))
                await send(message)

            return await api(scope, receive, no_store)
        return await site(scope, receive, send)

    return dispatch


app = create_site()


def warmed_site():
    """Uvicorn factory for the release worker. Finish cold imports before serving."""
    import numpy as np
    import pandas as pd

    from projects.landscape_img import service as landscape
    from projects.wnba_success import service as wnba

    college, roster = next(iter(wnba.SAMPLE["colleges"].items()))
    player = next(iter(roster["players"].values()))
    wnba.estimate(pd.DataFrame([player["features"]]), college)
    landscape.predict_tiles(
        np.zeros((1, *landscape.MODEL_INPUT_SIZE, 3), dtype=np.uint8)
    )
    return app
