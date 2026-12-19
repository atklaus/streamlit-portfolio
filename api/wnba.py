"""Roster selection is server-side. A failed live lookup never silently swaps players."""

from datetime import date
import os
from threading import BoundedSemaphore
from typing import Literal

from api.schemas import error_responses
from fastapi import APIRouter, BackgroundTasks, HTTPException
from api.telemetry import EventContext, record
from fastapi.responses import FileResponse
from requests import RequestException
import pandas as pd
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat

from projects.wnba_success import service, source

router = APIRouter(prefix="/api/v1/wnba", tags=["wnba"])
slots = BoundedSemaphore(2)


class RosterQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: Literal["sample", "live"]
    season: int | None = None
    college: str | None = Field(None, min_length=1, max_length=120)


class SamplePlayer(BaseModel):
    college: str
    player: str
    stats: dict[str, FiniteFloat]


class Roster(BaseModel):
    seasons: list[int]
    season: int
    colleges: list[str]
    college: str
    players: list[str]
    examples: list[SamplePlayer]


class PredictionRequest(RosterQuery):
    tracking: EventContext | None = None
    season: int
    college: str = Field(min_length=1, max_length=120)
    player: str = Field(min_length=1, max_length=120)


class Feature(BaseModel):
    name: str
    raw: FiniteFloat | None
    contribution: FiniteFloat
    used: FiniteFloat


class AwardCurve(BaseModel):
    rebounds: int
    # Array index is the hypothetical award count, from zero upwards.
    probabilities: list[FiniteFloat]


class Prediction(BaseModel):
    label: Literal[0, 1]
    probability: float | None = Field(ge=0, le=1)
    features: list[Feature]
    intercept: FiniteFloat
    stats: dict[str, FiniteFloat]
    scenarios: list[AwardCurve]


def _roster(query):
    sample = query.source == "sample"
    if not sample and os.getenv("WNBA_OFFLINE", "").lower() in (
        "1",
        "yes",
        "true",
        "y",
    ):
        raise HTTPException(503, "Live data is disabled. Choose the sample roster.")
    year = date.today().year
    seasons = [service.SAMPLE["season"]] if sample else list(range(year, year - 20, -1))
    season = query.season if query.season is not None else seasons[0]
    if season not in seasons:
        raise HTTPException(422, "Choose an available season.")
    teams = service.SAMPLE["colleges"] if sample else source.teams(season)
    if not teams:
        raise ValueError
    college = query.college or sorted(teams)[0]
    if college not in teams:
        raise HTTPException(422, "Choose a college from this season.")
    if sample:
        players = teams[college]["players"]
    else:
        try:
            players = source.roster(teams[college])
        except (ValueError, RequestException):
            # Preserve the available schools if just this roster is unavailable.
            players = {}
    if not players and isinstance(query, PredictionRequest):
        raise ValueError
    return Roster(
        seasons=seasons,
        season=season,
        colleges=sorted(teams),
        college=college,
        players=sorted(players),
        examples=[
            SamplePlayer(
                college=name,
                player=player,
                stats=service.career_stats(entry["features"]),
            )
            for name, team in sorted(teams.items())
            for player, entry in sorted(team["players"].items())
        ]
        if sample and not isinstance(query, PredictionRequest)
        else [],
    ), players


def _lookup(query):
    if not slots.acquire(blocking=False):
        raise HTTPException(503, "Roster lookup is busy. Try again shortly.")
    try:
        roster, players = _roster(query)
        if isinstance(query, PredictionRequest):
            if query.player not in players:
                raise HTTPException(422, "Choose a player on this roster.")
            entry = players[query.player]
            return (
                pd.DataFrame([entry["features"]])
                if query.source == "sample"
                else source.career(entry)
            )
        return roster
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            502,
            "Could not load the roster or career stats. Try again or choose the sample roster.",
        ) from None
    finally:
        slots.release()


@router.post("/roster", operation_id="wnba_roster", responses=error_responses(502, 503))
def roster(request: RosterQuery) -> Roster:
    return _lookup(request)


@router.post(
    "/predict", operation_id="predict_wnba", responses=error_responses(502, 503)
)
def predict(request: PredictionRequest, tasks: BackgroundTasks) -> Prediction:
    frame = _lookup(request)
    try:
        prediction = Prediction(
            **service.estimate(
                frame, request.college, sample_scenarios=request.source == "sample"
            )
        )
        if request.tracking:
            # Names have been matched against the server roster before logging.
            sample = request.source == "sample"
            tasks.add_task(
                record,
                request.tracking,
                "wnba_success",
                "predict",
                dict(
                    season=request.season,
                    college=request.college,
                    player=request.player,
                    offline_mode=sample,
                    data_source="offline" if sample else "live",
                ),
            )
        return prediction
    except Exception:
        raise HTTPException(
            503, "The model could not score these statistics. Try again later."
        ) from None


@router.get("/paper", operation_id="wnba_paper", response_class=FileResponse)
def paper():
    path = service.ROOT / "assets/Predicting_WNBA_Success.pdf"
    return FileResponse(path, media_type="application/pdf", filename=path.name)
