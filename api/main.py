from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from api.cleaner import router as cleaner_router
from api.wnba import router as wnba_router

from api.telemetry import router as telemetry_router
from api.limits import RequestLimits
from api.landscape import router as landscape_router
from api.schemas import HealthResponse


app = FastAPI(title="DataBuilds API", version="0.1.0")


@app.get(
    "/api/v1/health",
    response_model=HealthResponse,
    operation_id="get_health",
    tags=["system"],
)
def health() -> HealthResponse:
    """Liveness only; makes no assertions about data freshness or model availability."""
    return HealthResponse()


app.include_router(cleaner_router)
app.include_router(wnba_router)
app.include_router(telemetry_router)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422, content={"detail": "Check your entries and try again."}
    )


app.include_router(landscape_router)
app.add_middleware(RequestLimits)
