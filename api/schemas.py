from typing import Literal

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["ok"] = "ok"
    service: Literal["databuilds-api"] = "databuilds-api"
    version: str = "0.1.0"


class ErrorResponse(BaseModel):
    """Public failure reason without the original input or validation trace."""

    detail: str


def error_responses(*statuses: int):
    # RequestLimits bounds every POST body, including requests without Content-Length.
    return {code: {"model": ErrorResponse} for code in (408, 413, 422, *statuses)}
