"""Reference Cleaner contract. No upload contents are logged or persisted."""
from __future__ import annotations

import base64
import binascii
from pathlib import Path
from threading import BoundedSemaphore
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from projects.bibclean.service import CleanerInputError, RunOptions, run

router = APIRouter(prefix="/api/v1/cleaner", tags=["reference-cleaner"])
SLOTS = BoundedSemaphore(2)
FIXTURES = Path(__file__).resolve().parents[1] / "projects/bibclean/fixtures"


class CleanerFile(BaseModel):
    suffix: Literal[".csv", ".txt"]
    content: str = Field(max_length=2_796_204)


class CleanerOptions(BaseModel):
    model_config = ConfigDict(extra="forbid")
    auto_merge_threshold: int = Field(default=90, ge=0, le=100)
    review_threshold: int = Field(default=88, ge=0, le=100)
    doc_merge_threshold: int = Field(default=90, ge=50, le=100)
    max_candidates_per_ref: int = Field(default=50, ge=5, le=50)


class CleanerRequest(BaseModel):
    mode: Literal["clean", "merge"] = "clean"
    files: list[CleanerFile] = Field(default_factory=list, max_length=5)
    sample: Literal["scopus", "wos", "both"] | None = None
    options: CleanerOptions = Field(default_factory=CleanerOptions)


class CleanerExportRequest(CleanerRequest):
    operation_id: str = Field(pattern="^[a-f0-9]{64}$")
    approved: list[str] = Field(max_length=500)


class CleanerPair(BaseModel):
    id: str
    raw_reference_a: str
    raw_reference_b: str
    confidence: int


class CleanerSummary(BaseModel):
    documents: int
    unique_references: int
    clusters: int
    review_pairs: int


class CleanerArtifact(BaseModel):
    filename: str
    text: str


class CleanerResult(BaseModel):
    operation_id: str
    summary: CleanerSummary
    pairs: list[CleanerPair]
    exports: list[CleanerArtifact]


def _execute(request: CleanerRequest, approved=None, expected=None) -> CleanerResult:
    if request.sample and request.files:
        raise HTTPException(422, "Choose either a sample or uploaded files.")
    try:
        if request.sample:
            paths = {"scopus": ["scopus_sample.csv"], "wos": ["wos_sample.txt"], "both": ["scopus_sample.csv", "wos_sample.txt"]}[request.sample]
            files = [(Path(name).suffix, (FIXTURES / name).read_bytes()) for name in paths]
        else:
            files = [(file.suffix, base64.b64decode(file.content, validate=True)) for file in request.files]
    except (ValueError, binascii.Error):
        raise HTTPException(422, "Invalid encoded file.") from None
    if not SLOTS.acquire(blocking=False):
        raise HTTPException(503, "Cleaner is busy. Try again shortly.")
    try:
        result = run(files, request.mode, RunOptions(**request.options.model_dump()), approved, expected)
        result["exports"] = [{"filename": name, "text": content} for name, content in result["exports"]]
        return CleanerResult(**result)
    except CleanerInputError as exc:
        raise HTTPException(422, str(exc)) from None
    except Exception:
        raise HTTPException(422, "Unable to process the provided export.") from None
    finally:
        SLOTS.release()


@router.post("/analyze", response_model=CleanerResult, operation_id="analyze_references")
def analyze_references(request: CleanerRequest) -> CleanerResult:
    return _execute(request)


@router.post("/export", response_model=CleanerResult, operation_id="export_references")
def export_references(request: CleanerExportRequest) -> CleanerResult:
    return _execute(request, set(request.approved), request.operation_id)
