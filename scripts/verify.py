"""Unified local verification. Run with the project's Python environment."""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", action="store_true", help="Also run browser checks with installed Chromium.")
    parser.add_argument("--python-only", action="store_true")
    parser.add_argument("--legacy-only", action="store_true", help="Verify only the maintained Streamlit runtime.")
    parser.add_argument("--api-python", help="API environment interpreter; defaults to api/.venv/bin/python.")
    parser.add_argument("--allow-unsupported-python", action="store_true",
                        help="Run partial checks on an unsupported interpreter; report this limitation.")
    args = parser.parse_args()
    if not (3, 10) <= sys.version_info[:2] < (3, 12):
        print(f"Python {sys.version.split()[0]} is outside the supported >=3.10,<3.12 range.", flush=True)
        if not args.allow_unsupported_python:
            return 2
        print("Continuing with partial environment verification.", flush=True)
    source_paths = ["app.py", "app", "pages", "projects", "shared", "lib", "scripts", "analytics/pipelines"]
    tests = ["tests", "projects/bibclean/tests"]
    commands = [
        [sys.executable, "-m", "compileall", "-q", *source_paths],
        [sys.executable, "-m", "pytest", "-q", *tests],
    ]
    if (ROOT / "api/export_contracts.py").exists() and not args.legacy_only:
        api_python = args.api_python or os.environ.get("DATABUILDS_API_PYTHON") or str(ROOT / "api/.venv/bin/python")
        if not Path(api_python).is_file():
            print("API environment is missing. Install api/requirements-dev.txt in api/.venv or pass --api-python.", flush=True)
            return 2
        commands.extend([
            [api_python, "-m", "compileall", "-q", "api"],
            [api_python, "-m", "pytest", "-q", "api/tests"],
            [api_python, "-m", "api.export_contracts", "--check"],
        ])
    if (ROOT / "web/package.json").exists() and not args.python_only and not args.legacy_only:
        commands.append(["npm", "--prefix", "web", "run", "verify"])
        commands.append([api_python, "-m", "pytest", "-q", "api/release_checks.py"])
        if args.browser:
            commands.append(["npm", "--prefix", "web", "run", "verify:browser"])
    command_env = os.environ.copy()
    command_env.update(LOGGING_ENABLED="false", DATABUILDS_TELEMETRY="off")
    if args.browser and not args.legacy_only and not args.python_only:
        command_env["DATABUILDS_API_PYTHON"] = api_python
    for command in commands:
        print("Running: " + " ".join(command), flush=True)
        result = subprocess.run(command, cwd=ROOT, env=command_env)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
