"""Export OpenAPI and the small foundation response type from the running schema.

This deliberately handles only HealthResponse. Use a standard OpenAPI client
generator when product endpoints require a larger client surface.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from api.main import app
from api.schemas import HealthResponse

ROOT = Path(__file__).resolve().parents[1]


def contract_files() -> dict[Path, str]:
    properties = HealthResponse.model_json_schema()["properties"]
    lines = ["// Generated from api.schemas.HealthResponse. Do not edit.", "export type HealthResponse = {"]
    for name, schema in properties.items():
        if "const" in schema:
            annotation = json.dumps(schema["const"])
        elif schema.get("type") == "string":
            annotation = "string"
        else:
            raise ValueError(f"Unsupported foundation contract type: {name}")
        lines.append(f"  {name}: {annotation};")
    lines.append("};\n")
    return {
        ROOT / "contracts/openapi.json": json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n",
        ROOT / "web/src/api/health.generated.ts": "\n".join(lines),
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
