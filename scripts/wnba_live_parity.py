"""Run once with python -m scripts.wnba_live_parity in the Streamlit environment.

Fetch one current public roster and one player. Replay the identical three
responses to the legacy app and the new service without storing the HTML.
"""

from datetime import date
import os
from unittest.mock import patch

import numpy as np
import requests
from streamlit.testing.v1 import AppTest

from projects.wnba_success import service, source


def main():
    os.environ.update(
        LOGGING_ENABLED="false",
        LOG_SINK="stdout",
        APP_SAFE_MODE="false",
        WNBA_OFFLINE="0",
        MOD_ADMIN_ENABLED="false",
    )
    year = date.today().year
    college = "South Carolina"
    season = f"/cbb/seasons/women/{year}-school-stats.html"
    team = source.teams(year)[college]
    players = source.roster(team)
    player, path = next(iter(players.items()))
    prediction = service.estimate(source.career(path), college)
    responses = {key: source.fetch(key) for key in (season, team, path)}

    def replay(self, url, **kwargs):
        response = requests.Response()
        response.status_code = 200
        response.encoding = "utf-8"
        response._content = responses[
            url.removeprefix("https://www.sports-reference.com")
        ]
        return response

    page = AppTest.from_file("pages/2_wnba_success.py", default_timeout=120)
    page.session_state["wnba_college"] = college
    page.session_state["wnba_player"] = player
    with patch("requests.Session.get", replay):
        page.run()
        assert not page.exception, page.exception
        page.button(key="wnba_predict").click().run()
        assert not page.exception, page.exception
    legacy = page.session_state["wnba_prediction_result"]
    assert legacy["player_name"] == player
    assert legacy["predicted_value"] == prediction["label"]
    assert abs(legacy["probability"] - prediction["probability"]) < 1e-12
    selected = prediction["features"]
    assert list(legacy["display_df"].columns) == [f["name"] for f in selected]
    np.testing.assert_allclose(
        legacy["display_df"].iloc[0].to_numpy(dtype=float),
        np.array([f["raw"] for f in selected], dtype=float),
        rtol=0,
        atol=1e-12,
        equal_nan=True,
    )
    print(
        f"Matched selected inputs, label and probability for {year} {college} / {player}"
    )


if __name__ == "__main__":
    main()
