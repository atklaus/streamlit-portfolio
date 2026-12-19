from concurrent.futures import ThreadPoolExecutor
import json
from threading import Barrier
from unittest.mock import patch
from pathlib import Path

from fastapi.testclient import TestClient
import pandas as pd
import pytest

from api import wnba
from api.main import app
from projects.wnba_success import review, service, source

client = TestClient(app)
fixtures = json.loads(Path(__file__).with_name("wnba_streamlit.json").read_text())


def legacy(row):
    features = service.SAMPLE["colleges"][row["college"]]["players"][row["player"]][
        "features"
    ]
    return service.estimate(
        pd.DataFrame([features]), row["college"], sample_scenarios=True
    )


@pytest.mark.parametrize("row", fixtures, ids=lambda row: row["player"])
def test_streamlit_parity(row):
    result = legacy(row)
    assert result["label"] == row["label"]
    assert result["probability"] == pytest.approx(row["probability"], abs=1e-12)
    assert [f["name"] for f in result["features"]] == list(row["selected"])
    assert {f["name"]: f["raw"] for f in result["features"]} == row["selected"]


def test_invalid_roster_and_no_url_or_invented_probability(monkeypatch):
    query = dict(
        source="sample", season=2016, college="UConn", player="Breanna Stewart"
    )
    for changes in [
        dict(season=2022),
        dict(season=2023),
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
    <ul id="bling"><li>3x AP AA,2021-22 AP POY</li></ul>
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
    assert result.json()["stats"] == {"pg_pts": 18}
    assert result.json()["probability"] is result.json()["label"] is None
    assert raw["pg_pts"] == 18 and raw["adv_per_college"] == 24
    assert raw["AP_count"] == 4 and raw["award_count"] == 2
    monkeypatch.setattr(
        source, "fetch", lambda _: html.replace(b'id="bling"', b'id="unavailable"')
    )
    missing = source.career("/cbb/players/test.html")
    assert "AP_count" not in missing and "award_count" not in missing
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


def test_offline_profiles_stay_available_when_live_lookups_are_busy(monkeypatch):
    monkeypatch.delenv("WNBA_OFFLINE", raising=False)
    query = dict(source="sample", season=2016, college="UConn", player="Breanna Stewart")
    with wnba.slots, wnba.slots:
        busy = client.post("/api/v1/wnba/roster", json={"source": "live"})
        assert busy.status_code == 503
        assert "busy" in busy.text
        roster = client.post("/api/v1/wnba/roster", json={"source": "sample"})
        assert roster.status_code == 200, roster.text
        profile = client.post("/api/v1/wnba/predict", json=query)
        assert profile.status_code == 200, profile.text
        assert profile.json()["observed"] == 20


def test_simultaneous_first_predictions_share_one_model():
    row = fixtures[0]
    payload = {k: row[k] for k in ("college", "season", "player")}
    payload["season"] = 2016
    start = Barrier(4, timeout=15)

    def predict(_):
        with TestClient(app) as session:
            start.wait()
            response = session.post(
                "/api/v1/wnba/predict", json={**payload, "source": "sample"}
            )
            assert response.status_code == 200, response.text
            return response.json()

    service._cached_classifier.cache_clear()
    with (
        patch.object(service.joblib, "load", wraps=service.joblib.load) as load,
        ThreadPoolExecutor(max_workers=4) as pool,
    ):
        results = list(pool.map(predict, range(4)))
    assert load.call_count == 1
    assert results == [results[0]] * 4
    assert results[0]["label"] is results[0]["probability"] is None


def test_profiles_never_call_predict_or_return_estimates():
    roster = client.post("/api/v1/wnba/roster", json={"source": "sample"}).json()
    assert len(roster["examples"]) == 6
    assert ("Aliyah Collier", "Clemson", 2019) in {
        (e["player"], e["college"], e["end_year"]) for e in roster["examples"]
    }
    model = service.classifier()
    with (
        patch.object(model, "predict", side_effect=AssertionError),
        patch.object(model, "predict_proba", side_effect=AssertionError),
    ):
        for example in roster["examples"]:
            college, player = example["college"], example["player"]
            expected = review.COLLEGES[college]["players"][player]
            assert example["stats"] == service.career_stats(expected["features"])
            query = dict(
                source="sample",
                season=example["end_year"],
                college=college,
                player=player,
            )
            result = client.post("/api/v1/wnba/predict", json=query).json()
            assert result["status"] == "retired_ncaa_target"
            assert result["label"] is result["probability"] is None
            assert result["required"] == 20
            assert result["observed"] == (
                14 if player in ("Paige Bueckers", "Aliyah Collier") else 20
            )
            assert result["observed"] == sum(
                f["raw"] is not None for f in result["features"]
            )
            assert result["stats"] == example["stats"]
            assert all(set(r) == {"rebounds", "changes"} for r in result["scenarios"])


def test_legacy_sensitivity_deltas_are_not_probabilities():
    entry = review.COLLEGES["UConn"]["players"]["Breanna Stewart"]["features"]
    frame = pd.DataFrame([entry])
    result = review.inspect_career(frame, "UConn")
    model = service.classifier()

    def logit(df):
        return model.decision_function(service.build_model_input(df, "UConn"))[0]

    base = logit(frame)
    for row in result["scenarios"]:
        delta = (
            logit(
                frame.assign(
                    tot_drb=frame.tot_drb + row["rebounds"],
                    award_count=frame.award_count + 8,
                )
            )
            - base
        )
        assert row["changes"][8] == pytest.approx(delta, abs=1e-12)
    with pytest.raises(ValueError, match="fractions"):
        review.inspect_career(pd.DataFrame([{"pg_2p%": 58}]), "UConn")


def test_true_shooting_fraction_and_unique_career():
    assert (
        review.inspect_career(pd.DataFrame([{"adv_ts%": 1.2}]), "UConn")["observed"]
        == 1
    )
    with pytest.raises(ValueError, match="fractional"):
        review.inspect_career(pd.DataFrame([{"adv_ts%": 58}]), "UConn")
    with pytest.raises(ValueError, match="unambiguous"):
        review.inspect_career(pd.DataFrame([{}, {}]), "UConn")


def test_live_ambiguities_are_not_silently_merged(monkeypatch):
    roster = b'<table id="roster"><tr><td><a href="/cbb/players/a.html">Twin</a><a href="/cbb/players/b.html">Twin</a></td></tr></table>'
    monkeypatch.setattr(source, "fetch", lambda _: roster)
    with pytest.raises(ValueError, match="Ambiguous"):
        source.roster("/team")
    table = b'<table id="per_game"><tr><th>Season</th></tr><tr><td>Career</td></tr><tr><td>Career</td></tr></table>'
    monkeypatch.setattr(source, "fetch", lambda _: table)
    with pytest.raises(ValueError, match="Ambiguous"):
        source.career("/player")


def test_actual_model_curves_medians_and_contributions():
    from math import exp

    row = fixtures[0]
    result = legacy(row)
    used = {f["name"]: f["used"] for f in result["features"]}
    assert (
        used["tot_drb"] == 428 and used["award_count"] == 3 and used["pg_pts"] == 19.8
    )
    logit = result["intercept"] + sum(f["contribution"] for f in result["features"])
    assert 1 / (1 + exp(-logit)) == pytest.approx(row["probability"], abs=1e-12)
    curves = {r["rebounds"]: r["probabilities"] for r in result["scenarios"]}
    assert curves[428][3] == pytest.approx(row["probability"], abs=1e-12)
    assert len(curves) == 5 and all(len(curve) == 9 for curve in curves.values())
    original = service.SAMPLE["colleges"][row["college"]]["players"][row["player"]][
        "features"
    ]
    for rebounds, awards in [(200, 0), (600, 6), (800, 8)]:
        frame = pd.DataFrame([dict(original, award_count=awards, tot_drb=rebounds)])
        reference = service.estimate(frame, row["college"])
        assert curves[rebounds][awards] == pytest.approx(
            reference["probability"], abs=1e-12
        )
        assert reference["scenarios"] == []
    assert "tot_drb" not in original and "award_count" not in original
    assert all(row["selected"][name] is None for name in ["tot_drb", "award_count"])
    metadata = service.SCHEMA["target_metadata"]
    assert metadata["class_balance"]["labeled_count"] == 532
    assert metadata["class_balance"]["positive_count"] == 133
    quartiles = metadata["career_win_shares_stats"]
    assert [quartiles[k] for k in ("p25", "p50", "p75")] == pytest.approx(
        [12.575, 17.5, 22.425]
    )
    assert metadata["threshold"] == quartiles["p75"]
