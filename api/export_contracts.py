"""Export the API schema for the web project's openapi-typescript generator."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from api.main import app

ROOT = Path(__file__).resolve().parents[1]


def contract_files() -> dict[Path, str]:
    return {
        ROOT / "contracts/openapi.json": json.dumps(
            app.openapi(), indent=2, sort_keys=True
        )
        + "\n",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    stale = []
    for path, content in contract_files().items():
        if args.check:
            if not path.exists() or path.read_text() != content:
                stale.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content)
    if stale:
        print("Contract drift: " + ", ".join(stale))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
