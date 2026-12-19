"""Reference Cleaner contract. No upload contents are logged or persisted."""

from __future__ import annotations

import base64
import binascii
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from pathlib import Path
from typing import Annotated, Literal

from api.schemas import error_responses
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from projects.bibclean import config
from projects.bibclean.service import CleanerInputError, RunOptions, run

router = APIRouter(prefix="/api/v1/cleaner", tags=["reference-cleaner"])
FIXTURES = Path(__file__).resolve().parents[1] / "projects/bibclean/fixtures"


class CleanerFile(BaseModel):
    suffix: Literal[".csv", ".txt"]
    content: str = Field(max_length=2_796_204)


class CleanerOptions(BaseModel):
    model_config = ConfigDict(extra="forbid")
    auto_merge_threshold: int = Field(default=90, ge=0, le=100)
    review_threshold: int = Field(default=88, ge=0, le=100)
    doc_merge_threshold: int = Field(default=90, ge=50, le=100)
    max_candidates_per_ref: int = Field(default=50, ge=5, le=200)
    enable_structured_override: bool = True
    enable_initials_normalization: bool = True
    journal_match_bonus: int = Field(3, ge=0, le=10)
    boilerplate_tokens: tuple[
        Annotated[str, Field(min_length=1, max_length=40)], ...
    ] = Field(tuple(config.boilerplate_tokens), max_length=40)
    verbose: bool = False
    deduplicate: bool = False


class CleanerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["clean", "merge"] = "clean"
    files: list[CleanerFile] = Field(default_factory=list, max_length=5)
    sample: Literal["scopus", "wos", "both"] | None = None
    options: CleanerOptions = Field(default_factory=CleanerOptions)


class CleanerExportRequest(CleanerRequest):
    operation_id: str = Field(pattern="^[a-f0-9]{64}$")
    approved: list[str] = Field(max_length=500)
    kept: list[str] = Field(default_factory=list, max_length=500)
    preferred: dict[str, Literal["a", "b"]] = Field(
        default_factory=dict, max_length=500
    )


class MappingRow(BaseModel):
    raw_reference: str
    canonical_reference: str
    confidence: int
    cluster_id: int
    reason: str


class SourceSummary(BaseModel):
    format: Literal["scopus_csv", "wos_plaintext"]
    documents: int
    references: int


class ParsedCitation(BaseModel):
    normalized: str
    year: str | None
    first_author: str | None
    volume: str | None
    page: str | None
    doi: str | None
    journal: str | None


class MatchEvidence(BaseModel):
    a: ParsedCitation
    b: ParsedCitation
    group: Literal["doi", "ya", "tb", "pref"]
    token_score: float
    adjustment: int
    structured_floor: bool


class CleanerPair(BaseModel):
    id: str
    raw_reference_a: str
    raw_reference_b: str
    confidence: int
    evidence: MatchEvidence


class CleanerSummary(BaseModel):
    documents: int
    references: int
    canonical_documents: int
    merged_clusters: int
    unique_references: int
    clusters: int
    review_pairs: int
    missing_doi: int
    doi_groups: int
    compared_pairs: int
    ambiguous_documents: int
    final_clusters: int
    protected_cells: int


class CleanerArtifact(BaseModel):
    filename: str
    text: str


class CleanerResult(BaseModel):
    operation_id: str
    summary: CleanerSummary
    sources: list[SourceSummary]
    mapping: list[MappingRow]
    pairs: list[CleanerPair]
    exports: list[CleanerArtifact]
    archive: str | None = None


def _execute(
    request: CleanerRequest, approved=None, expected=None, kept=None, preferred=None
) -> CleanerResult:
    if request.sample and request.files:
        raise HTTPException(422, "Choose either a sample or uploaded files.")
    try:
        if request.sample:
            paths = {
                "scopus": ["scopus_sample.csv"],
                "wos": ["wos_sample.txt"],
                "both": ["scopus_sample.csv", "wos_sample.txt"],
            }[request.sample]
            files = [
                (Path(name).suffix, (FIXTURES / name).read_bytes()) for name in paths
            ]
        else:
            files = [
                (file.suffix, base64.b64decode(file.content, validate=True))
                for file in request.files
            ]
    except (ValueError, binascii.Error):
        raise HTTPException(
            422,
            "Could not read the upload. Choose the file again or try another export.",
        ) from None
    try:
        result = run(
            files,
            request.mode,
            RunOptions(**request.options.model_dump()),
            approved,
            expected,
            kept,
            preferred,
        )
        if result["exports"]:
            # Only fixed service-generated filenames. Stable metadata for repeat downloads.
            output = BytesIO()
            with ZipFile(output, "w") as archive:
                for name, content in result["exports"]:
                    archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
            result["archive"] = base64.b64encode(output.getvalue()).decode("ascii")
        result["exports"] = [
            {"filename": name, "text": content} for name, content in result["exports"]
        ]
        return CleanerResult(**result)
    except CleanerInputError as exc:
        raise HTTPException(422, str(exc)) from None
    except Exception:
        raise HTTPException(
            422,
            "Could not process this export. Check that it is a Scopus CSV with a "
            "References column or a Web of Science plain text file.",
        ) from None


@router.post(
    "/analyze",
    response_model=CleanerResult,
    operation_id="analyze_references",
    responses=error_responses(503),
)
def analyze_references(request: CleanerRequest) -> CleanerResult:
    return _execute(request)


@router.post(
    "/export",
    response_model=CleanerResult,
    operation_id="export_references",
    responses=error_responses(503),
)
def export_references(request: CleanerExportRequest) -> CleanerResult:
    return _execute(
        request,
        set(request.approved),
        request.operation_id,
        set(request.kept),
        request.preferred,
    )
