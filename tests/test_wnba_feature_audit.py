import json
from pathlib import Path

import pytest

from scripts import recover_wnba_careers as recovery
from scripts import wnba_feature_audit as audit
from projects.wnba_success import service


def test_historical_fixture_replay_and_selected_order(capsys):
    audit.main()
    report = json.loads(capsys.readouterr().out)
    fixtures = json.loads(
        (
            Path(__file__).resolve().parents[1] / "api/tests/wnba_streamlit.json"
        ).read_text()
    )
    params = report["parameters"]
    assert list(params) == recovery.SELECTED
    for row, expected in zip(
        report["catalogs"]["offline_catalog.json"], fixtures, strict=True
    ):
        assert row["player"] == expected["player"]
        assert row["supplied"] == 8
        assert row["observed"] == ["pg_2p%", "pg_pts"]
        assert all(params[k]["beta"] < 0 for k in row["observed"])
        assert row["imputed"] == [
            k for k, v in expected["selected"].items() if v is None
        ]
        assert row["legacy_ncaa_score"] == pytest.approx(
            expected["probability"], abs=1e-12
        )
        assert row["imputed_logit"] == pytest.approx(0.240074562275)


def test_curated_college_inputs_have_consistent_units_and_totals():
    catalog = json.loads(recovery.CATALOG.read_text())
    assert catalog["revision"] == recovery.REVISION
    for player, college, year, points, citation in recovery.RECORDS:
        record = catalog["colleges"][college]["players"][player]
        assert (record["end_year"], record["reference"]) == (year, citation)
        f = record["features"]
        assert set(f) == set(recovery.SELECTED).union(service.CONTEXT_STATS)
        assert f["adv_mp"] == f["tot_mp"]
        assert f["adv_g"] == f["pg_g"]
        assert f["pg_2p%"] == f["tot_2p%"] == round(f["tot_2p"] / f["tot_2pa"], 3)
        assert f["tot_pts"] == points == 3 * f["tot_fg"] - f["tot_2p"] + f["tot_ft"]
        assert f["pg_pts"] == round(points / f["pg_g"], 1)
        assert 0 < f["adv_ts%"] < 1


def test_training_award_rules_preserve_multipliers_only_for_ap():
    assert recovery.historical_awards("4x AP AA,2021-22 AP POY,2x SEC POY") == (5, 3)
    assert recovery.historical_awards(None) == (0, 0)
