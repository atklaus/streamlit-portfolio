from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from api.cleaner import router as cleaner_router
from api.wnba import router as wnba_router

from api.schemas import HealthResponse


app = FastAPI(title="DataBuilds API", version="0.1.0")


@app.get("/api/v1/health", response_model=HealthResponse, operation_id="get_health", tags=["system"])
def health() -> HealthResponse:
    """Liveness only; makes no assertions about data freshness or model availability."""
    return HealthResponse()


app.include_router(cleaner_router)
app.include_router(wnba_router)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": "Invalid request body or options."})


class BoundedCleanerBody:
    """Bound received request bytes before FastAPI parses user-supplied JSON."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api/v1/cleaner/"):
            return await self.app(scope, receive, send)
        parts = []
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            part = message.get("body", b"")
            size += len(part)
            if size > 3 * 1024 * 1024:
                return await JSONResponse(status_code=413, content={"detail": "Upload exceeds the allowed size."})(scope, receive, send)
            parts.append(part)
            if not message.get("more_body", False):
                break
        async def replay():
            return {"type": "http.request", "body": b"".join(parts), "more_body": False}
        return await self.app(scope, replay, send)


app.add_middleware(BoundedCleanerBody)
