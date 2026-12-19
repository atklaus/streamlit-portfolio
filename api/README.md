# DataBuilds API

Use Python 3.11 from the repository root. The API installs its own model dependencies and does not need Streamlit. The development requirements include TensorFlow, OpenCV and the test dependencies.

```sh
python3.11 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
api/.venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

For the actual combined site, build the web project and use [the preview command](../docs/redesign/IMPLEMENTATION.md#local-run). That entry point serves the public API and finite site routes together. Keep telemetry disabled locally. Use `WNBA_OFFLINE=1` to block network roster lookups.

| API under `/api/v1` | Purpose |
| --- | --- |
| GET `/health` | Process liveness only |
| POST `/wnba/roster`, `/wnba/predict` | [College profiles, coverage and retired-model diagnostics](../docs/wnba-review.md). Both professional label and probability are null |
| GET `/wnba/paper` | Original study PDF |
| POST `/landscape/classify` | Raw `application/octet-stream` image bytes and six class scores |
| POST `/cleaner/analyze`, `/cleaner/export` | Fixtures or base64 file contents and suffixes, options and operation-specific review decisions |
| POST `/events` | Write-only, opt-in event metadata. No public analytics queries |

Regenerate contracts and verify changes with the following commands.

```sh
api/.venv/bin/python -m api.export_contracts
npm --prefix web run contracts
api/.venv/bin/python -m api.export_contracts --check
npm --prefix web run contracts:check
api/.venv/bin/python -m pytest -q api/tests
npm --prefix web run build
api/.venv/bin/python -m pytest -q api/release_checks.py
```

See the [page audit and measured behavior](../docs/redesign/IMPLEMENTATION.md) and [release constraints](../docs/redesign/RELEASE.md) before changing worker counts or telemetry settings.
