"""Unified local verification. Run with the project's Python environment."""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--python-only", action="store_true")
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
    if (ROOT / "api").exists():
        source_paths.append("api")
        tests.append("api/tests")
    commands = [
        [sys.executable, "-m", "compileall", "-q", *source_paths],
        [sys.executable, "-m", "pytest", "-q", *tests],
    ]
    if (ROOT / "api/export_contracts.py").exists():
        commands.append([sys.executable, "-m", "api.export_contracts", "--check"])
    if (ROOT / "web/package.json").exists() and not args.python_only:
        commands.append(["npm", "--prefix", "web", "run", "verify"])
    for command in commands:
        print("Running: " + " ".join(command), flush=True)
        result = subprocess.run(command, cwd=ROOT)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
