from fastapi import FastAPI

from api.schemas import HealthResponse


app = FastAPI(title="DataBuilds API", version="0.1.0")


@app.get("/api/v1/health", response_model=HealthResponse, operation_id="get_health", tags=["system"])
def health() -> HealthResponse:
    """Liveness only; makes no assertions about data freshness or model availability."""
    return HealthResponse()
