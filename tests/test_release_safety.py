"""Regression checks for release ownership and workflow dependency drift."""
from __future__ import annotations

import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _publisher():
    spec = importlib.util.spec_from_file_location("seo_publisher", ROOT / "scripts/publish_seo_static.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_default_site_publish_is_a_dry_run(monkeypatch, capsys):
    publisher = _publisher()

    def unexpected_client():
        raise AssertionError("Dry run must not create a storage client.")

    monkeypatch.setattr(publisher, "_build_client", unexpected_client)
    monkeypatch.setenv("R2_BUCKET", "configured-public-bucket")
    monkeypatch.setenv("R2_ACCESS_KEY_ID", "test-access-key")
    monkeypatch.setenv("R2_SECRET_ACCESS_KEY", "test-secret-key")
    assert publisher.main([]) == 0
    assert "Dry run: index.html" in capsys.readouterr().out


def test_explicit_site_release_owns_exactly_the_five_public_assets(monkeypatch):
    publisher = _publisher()
    writes = []

    class Client:
        def put_object(self, **kwargs):
            writes.append(kwargs)

    monkeypatch.setenv("R2_BUCKET", "test-site-release")
    monkeypatch.setattr(publisher, "_build_client", lambda: Client())
    assert publisher.main(["--publish"]) == 0
    assert {item["Key"] for item in writes} == {
        "index.html", "sitemap.xml", "robots.txt", "og-image.png", "favicon.ico"
    }
    assert all(item["Bucket"] == "test-site-release" for item in writes)


def test_analytics_cannot_publish_site_documents_or_branding():
    for path in (ROOT / ".github/workflows").iterdir():
        if path.suffix not in {".yml", ".yaml"}:
            continue
        assert "python scripts/publish_seo_static.py" not in path.read_text()


def test_scheduled_duckdb_matches_the_lockfile():
    lock = (ROOT / "poetry.lock").read_text()
    locked = re.search(r'name = "duckdb"\nversion = "([^"]+)"', lock).group(1)
    workflow = (ROOT / ".github/workflows/telemetry_iceberg_nightly.yaml").read_text()
    scheduled = re.search(r'"duckdb==([^"]+)"', workflow).group(1)
    assert scheduled == locked
