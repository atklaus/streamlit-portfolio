"""Regression checks for the local verifier without a browser installation."""

import socket
import sys

import pytest

from scripts import verify_browser


def test_preview_preserves_existing_listener_and_releases_own_socket(monkeypatch, tmp_path):
    monkeypatch.setattr(verify_browser, "PYTHON", sys.executable)
    monkeypatch.setenv("DATABUILDS_TELEMETRY", "off")
    with socket.socket() as existing:
        existing.bind(("127.0.0.1", 0))
        existing.listen()
        with pytest.raises(RuntimeError, match="failed probe"):
            with verify_browser.serve(tmp_path) as port:
                assert existing.getsockname()[1] != port
                raise RuntimeError("failed probe")
        with socket.socket() as client:
            assert client.connect_ex(("127.0.0.1", port)) != 0
        with socket.create_connection(existing.getsockname(), timeout=1):
            pass


def test_missing_capture_fails_review(tmp_path):
    with pytest.raises(SystemExit, match="Expected 21 captures"):
        verify_browser.verify_captures(tmp_path)
