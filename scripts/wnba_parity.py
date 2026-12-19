"""Capture offline predictions from the archived Streamlit harness for forensic comparisons."""

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.update(
    LOGGING_ENABLED="false",
    LOG_SINK="stdout",
    WNBA_OFFLINE="1",
    APP_ENV="local",
    APP_SAFE_MODE="false",
    MOD_ADMIN_ENABLED="false",
)
from streamlit.testing.v1 import AppTest

if __name__ == "__main__":
    catalog = json.loads(
        (ROOT / "projects/wnba_success/fixtures/offline_catalog.json").read_text()
    )
    rows = []
    for college, team in catalog["colleges"].items():
        page = AppTest.from_file(
            str(ROOT / "scripts/legacy_wnba_streamlit.py"), default_timeout=240
        ).run()
        page.selectbox(key="wnba_college").select(college).run()
        for player in team["players"]:
            page.selectbox(key="wnba_player").select(player).run()
            page.button(key="wnba_predict").click().run()
            assert not page.exception and not page.error
            result = page.session_state["wnba_prediction_result"]
            assert result["player_name"] == player
            rows.append(
                dict(
                    season=catalog["season"],
                    college=college,
                    player=player,
                    label=result["predicted_value"],
                    probability=result["probability"],
                    selected=json.loads(result["display_df"].to_json(orient="records"))[
                        0
                    ],
                )
            )
    (ROOT / "api/tests/wnba_streamlit.json").write_text(
        json.dumps(rows, indent=2) + "\n"
    )
