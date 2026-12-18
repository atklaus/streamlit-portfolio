"""Local discovery probe; run from a disposable checkout with --output PATH.

Disables telemetry, .env loading, and Streamlit secrets during app probes. The
app-generated sitemap is restored. Historical baseline.json is never overwritten.
This records failures; it does not replace CI or certify the deployment runtime.
"""
from __future__ import annotations

import argparse
import importlib.metadata
import json
import os
import platform
import re
import subprocess
import sys
import traceback
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)
sys.path.insert(0, str(ROOT))
os.environ.update(
    LOGGING_ENABLED="false", LOG_SINK="stdout", WNBA_OFFLINE="1",
    APP_ENV="local", APP_BASE_PATH="/app", APP_SAFE_MODE="false",
    MOD_ADMIN_ENABLED="false",
)
for key in list(os.environ):
    if key.startswith(("R2_", "SPACES_", "S3_", "AWS_")):
        os.environ.pop(key)


@contextmanager
def record_check(target, key):
    try:
        yield
    except Exception as exc:
        target[key] = {
            "probe_error": type(exc).__name__, "message": str(exc),
            "traceback": traceback.format_exc(),
        }


def state(at):
    return {
        "exceptions": [item.message for item in at.exception],
        "errors": [item.value for item in at.error],
        "warnings": [item.value for item in at.warning],
    }


def run_checks(result):
    from streamlit.testing.v1 import AppTest

    def page(name):
        return AppTest.from_file(f"pages/{name}", default_timeout=30).run()

    with record_check(result, "source_commit"):
        result["source_commit"] = subprocess.check_output(
            ["git", "rev-parse", "HEAD"], text=True
        ).strip()
    result["environment"] = {"python": platform.python_version()}
    for name in ["streamlit", "numpy", "pandas", "scikit-learn", "duckdb", "python-dotenv"]:
        try:
            result["environment"][name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            result["environment"][name] = None
    supported = (3, 10) <= sys.version_info[:2] < (3, 12)
    result["supported_python"] = supported
    if not supported:
        result["limitations"].append("Interpreter is outside declared >=3.10,<3.12 range.")
    locked = dict(re.findall(r'name = "([^"\n]+)"\nversion = "([^"\n]+)"',
                             (ROOT / "poetry.lock").read_text()))
    result["dependency_differences"] = {
        name: {"actual": actual, "locked": locked.get(name)}
        for name, actual in result["environment"].items()
        if name != "python" and actual != locked.get(name)
    }
    if result["dependency_differences"]:
        result["limitations"].append("Installed dependencies differ from poetry.lock; see differences.")
    with record_check(result, "pytest"):
        tests = subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "tests", "projects/bibclean/tests"],
            text=True, capture_output=True,
        )
        result["pytest"] = {"exit_code": tests.returncode, "output": tests.stdout + tests.stderr}

    sitemap = ROOT / "static/sitemap.xml"
    original = sitemap.read_bytes()
    try:
        with record_check(result, "entrypoint"):
            app = AppTest.from_file("app.py", default_timeout=30).run()
            result["entrypoint"] = state(app)
        result["page_initialization"] = {}
        for name in sorted(p.name for p in (ROOT / "pages").glob("*.py")):
            with record_check(result["page_initialization"], name):
                result["page_initialization"][name] = state(page(name))
        result["navigation"] = {}
        for name in ["2_wnba_success.py", "4_game_of_life.py", "5_ellipses.py",
                     "6_happy_prime.py", "8_bibliometrix_reference_cleaner.py"]:
            with record_check(result["navigation"], name):
                app.switch_page(f"pages/{name}").run()
                result["navigation"][name] = state(app)
        workflows = result["workflows"] = {}
        for sample in ["scopus", "wos"]:
            key = f"bibclean_{sample}"
            with record_check(workflows, key):
                at = page("8_bibliometrix_reference_cleaner.py")
                at.button(key=f"bibclean_sample_{sample}").click().run()
                at.button(key="bibclean_run_Mode A").click().run()
                data = at.session_state["bibclean"]
                workflows[key] = {
                    **state(at), "stage": data["stage"],
                    "summary": data["outputs"].get("summary"),
                    "downloads": len(at.get("download_button")),
                }
        with record_check(workflows, "wnba_offline"):
            at = page("2_wnba_success.py")
            at.button(key="wnba_predict").click().run()
            prediction = at.session_state["wnba_prediction_result"]
            workflows["wnba_offline"] = {
                **state(at), "prediction": {
                    key: prediction[key]
                    for key in ["player_name", "predicted_value", "probability", "confidence_band"]
                } if prediction else None,
            }
        with record_check(workflows, "game_of_life"):
            at = page("4_game_of_life.py")
            at.number_input(key="gof_iters").set_value(2)
            at.button[0].click().run()
            workflows["game_of_life"] = state(at)
        with record_check(workflows, "ellipses"):
            at = page("5_ellipses.py")
            at.text_input(key="elip_iters").set_value("200")
            at.button(key="submit_ellipses").click().run()
            workflows["ellipses"] = {**state(at), "info": [x.value for x in at.info]}
        with record_check(workflows, "happy_prime"):
            at = page("6_happy_prime.py")
            at.text_input(key="hp_input").set_value("13")
            at.button(key="submit_happy_prime").click().run()
            workflows["happy_prime"] = {
                **state(at), "result": [x.value for x in at.markdown if "13 is a" in x.value]
            }
    finally:
        sitemap.write_bytes(original)


def contains_findings(value):
    if isinstance(value, dict):
        if value.get("probe_error") or value.get("exceptions") or value.get("errors"):
            return True
        if isinstance(value.get("exit_code"), int) and value["exit_code"] != 0:
            return True
        return any(contains_findings(v) for v in value.values())
    if isinstance(value, list):
        return any(contains_findings(v) for v in value)
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path, help="Fresh JSON output path.")
    parser.add_argument("--context-note", action="append", default=[],
                        help="Explicit observed limitation from this run, such as a denied server bind.")
    args = parser.parse_args()
    output = args.output.resolve()
    if output == (ROOT / "docs/redesign/baseline.json").resolve() or output.exists():
        parser.error("Choose a new output path; historical records are never overwritten.")
    result = {
        "scope": "offline-input app probes with .env and Streamlit secret lookup disabled",
        "started_at": datetime.now(timezone.utc).isoformat(), "status": "partial",
        "limitations": [
            "This probe does not run browser/responsive checks or verify download bytes.",
            "This probe does not run credentialed R2/Iceberg integration, dbt builds, or live scraping.",
        ],
        "context_notes": args.context_note,
    }
    try:
        import streamlit as st
        with patch("dotenv.load_dotenv", return_value=False), patch.object(st, "secrets", {}):
            run_checks(result)
        result["status"] = "completed"
    except BaseException as exc:
        result["aborted"] = {
            "probe_error": type(exc).__name__, "message": str(exc),
            "traceback": traceback.format_exc(),
        }
    finally:
        result["finished_at"] = datetime.now(timezone.utc).isoformat()
        result["has_findings"] = contains_findings(result)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(result, indent=2, default=str) + "\n")
        print(f"Recorded {output}; status={result['status']}; findings={result['has_findings']}")
    return 1 if result["has_findings"] or result["status"] != "completed" else 0


if __name__ == "__main__":
    raise SystemExit(main())
