from concurrent.futures import ThreadPoolExecutor
import json
from threading import Barrier
from unittest.mock import patch
from pathlib import Path

from fastapi.testclient import TestClient
import pandas as pd
import pytest

from api.main import app
from projects.wnba_success import service, source

client = TestClient(app)
fixtures = json.loads(Path(__file__).with_name("wnba_streamlit.json").read_text())


@pytest.mark.parametrize("row", fixtures, ids=lambda row: row["player"])
def test_streamlit_parity(row):
    request = {k: row[k] for k in ("college", "season", "player")}
    response = client.post("/api/v1/wnba/predict", json={**request, "source": "sample"})
    assert response.status_code == 200
    result = response.json()
    assert result["label"] == row["label"]
    assert result["probability"] == pytest.approx(row["probability"], abs=1e-12)
    assert [f["name"] for f in result["features"]] == list(row["selected"])
    assert {f["name"]: f["raw"] for f in result["features"]} == row["selected"]


def test_invalid_roster_and_no_url_or_invented_probability(monkeypatch):
    query = dict(
        source="sample", season=2023, college="UConn", player="Breanna Stewart"
    )
    for changes in [
        dict(season=2022),
        dict(player="Unknown"),
        dict(player_url="http://localhost"),
    ]:
        assert (
            client.post("/api/v1/wnba/predict", json={**query, **changes}).status_code
            == 422
        )
    monkeypatch.setattr(service, "positive_probability", lambda *_: None)
    assert client.post("/api/v1/wnba/predict", json=query).json()["probability"] is None
    assert client.get("/api/v1/wnba/paper").content.startswith(b"%PDF")


def test_live_roster_career_and_derived_inputs(monkeypatch):
    monkeypatch.delenv("WNBA_OFFLINE", raising=False)
    html = b"""
    <a href="/cbb/schools/connecticut/women/2023.html">Connecticut</a>
    <h2>Roster</h2><table><tr><td><a href="/cbb/players/test.html">Example</a></td></tr></table>
    <ul id="bling"><li>2021 2022 AP All-American</li></ul>
    """ + b"".join(
        b'<table id="' + key + b'"><tr><th>Season</th><th>PTS</th><th>PER</th></tr>'
        b"<tr><td>2023</td><td>7</td><td>5</td></tr>"
        b"<tr><td>Career</td><td>18</td><td>24</td></tr></table>"
        for key in (b"per_game", b"advanced", b"totals")
    )
    monkeypatch.setattr(source, "fetch", lambda path: html)
    query = dict(source="live", season=2023)
    assert client.post("/api/v1/wnba/roster", json=query).json()["players"] == [
        "Example"
    ]
    result = client.post(
        "/api/v1/wnba/predict",
        json=dict(query, college="Connecticut", player="Example"),
    )
    raw = {f["name"]: f["raw"] for f in result.json()["features"]}
    assert raw["pg_pts"] == 18 and raw["adv_per_college"] == 24
    assert raw["AP_count"] is None and raw["award_count"] == 2
    assert source.career("/cbb/players/test.html")["ap_count"].iloc[0] == 2
    frame = service.build_model_input(
        pd.DataFrame([dict(pg_fg=4, pg_3p=2, pg_fga=10, pg_conf="Big 10")]),
        "Connecticut",
    )
    assert list(frame.columns) == service.SCHEMA["features"]
    assert frame["adv_efg%"][0] == 0.5
    assert frame["college_team_UConn"][0] == frame["conference_Big Ten"][0] == 1
    monkeypatch.setattr(source, "fetch", lambda path: html.split(b"<h2>")[0])
    unavailable = client.post("/api/v1/wnba/roster", json=query).json()
    assert unavailable["colleges"] == ["Connecticut"] and not unavailable["players"]
    assert (
        client.post(
            "/api/v1/wnba/predict",
            json=dict(query, college="Connecticut", player="Example"),
        ).status_code
        == 502
    )
    monkeypatch.setattr(source, "fetch", lambda path: b"")
    assert client.post("/api/v1/wnba/roster", json=query).status_code == 502


def test_simultaneous_first_predictions_share_one_model():
    row = fixtures[0]
    payload = {k: row[k] for k in ("college", "season", "player")}
    start = Barrier(4, timeout=15)

    def predict(_):
        with TestClient(app) as session:
            start.wait()
            response = session.post(
                "/api/v1/wnba/predict", json={**payload, "source": "sample"}
            )
            assert response.status_code == 200
            return response.json()

    service._cached_classifier.cache_clear()
    with (
        patch.object(service.joblib, "load", wraps=service.joblib.load) as load,
        ThreadPoolExecutor(max_workers=4) as pool,
    ):
        results = list(pool.map(predict, range(4)))
    assert load.call_count == 1
    assert results == [results[0]] * 4
    assert results[0]["label"] == row["label"]
    assert results[0]["probability"] == pytest.approx(row["probability"], abs=1e-12)
