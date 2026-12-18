# Minimal API foundation

Use a small independent Python environment so the API does not install TensorFlow,
Streamlit or analytics tooling.

```
python -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
api/.venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
api/.venv/bin/python -m pytest api/tests
api/.venv/bin/python -m api.export_contracts
api/.venv/bin/python -m api.export_contracts --check
```

The only application endpoint is `/api/v1/health`. It is liveness, not a data/model
readiness claim. Pydantic owns the response shape; OpenAPI and the small TypeScript
health type are generated from it. New project endpoints arrive with their project
migrations. There is no database, authentication scaffold, background queue, storage
configuration or production deployment in this increment.
