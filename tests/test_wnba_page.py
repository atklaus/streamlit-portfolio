"""The previous page URL must be safe even outside the React application."""

from streamlit.testing.v1 import AppTest


def test_streamlit_uses_career_profiles_instead_of_legacy_predictions(monkeypatch):
    for name, value in {
        "LOGGING_ENABLED": "false",
        "APP_ENV": "local",
        "APP_SAFE_MODE": "false",
        "WNBA_OFFLINE": "1",
        "MOD_ADMIN_ENABLED": "false",
    }.items():
        monkeypatch.setenv(name, value)
    page = AppTest.from_file("pages/2_wnba_success.py", default_timeout=60).run()
    assert not page.exception and "predictions are unavailable" in page.info[0].value
    assert len(page.multiselect[0].options) == 6
    assert not any(button.key == "wnba_predict" for button in page.button)
    assert "wnba_prediction_result" not in page.session_state
