from typing import Annotated

from api.schemas import error_responses
from fastapi import APIRouter, Body, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/v1/landscape", tags=["landscape"])


class SceneScore(BaseModel):
    label: str
    probability: float = Field(ge=0, le=1)
    votes: int


class TilePrediction(BaseModel):
    """Visible rectangle in the resized RGB frame, excluding replicated edges."""

    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    label: str
    scores: dict[str, Annotated[float, Field(ge=0, le=1)]]


class LandscapeResult(BaseModel):
    inference_ms: float = Field(ge=0)
    stored_orientation: bool
    tile_width: int
    tile_height: int
    regions: list[TilePrediction] = Field(min_length=1, max_length=100)
    width: int
    height: int
    resized_width: int
    resized_height: int
    tiles: int
    label: str
    scores: list[SceneScore]


@router.post(
    "/classify", operation_id="classify_landscape", responses=error_responses(415, 503)
)
def classify(
    image: Annotated[bytes, Body(media_type="application/octet-stream")],
) -> LandscapeResult:
    try:
        from projects.landscape_img import service

        try:
            return LandscapeResult(**service.classify(image))
        except service.InvalidImage as exc:
            raise HTTPException(422, str(exc)) from None
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            503, "The image classifier is unavailable. Try again in a moment."
        ) from None
