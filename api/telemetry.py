"""Opt-in, write-only telemetry for one API process. No arbitrary client payloads."""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from functools import lru_cache
import gzip
import json
import logging
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from typing import Literal
from uuid import UUID

from api.schemas import error_responses
from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel, ConfigDict, model_validator
from lib.storage import paths
from lib.storage.s3_compat import StorageConfig, get_client

router = APIRouter(prefix="/api/v1", tags=["telemetry"])
logger = logging.getLogger(__name__)
_init_lock = Lock()
FORMS = {
    "landscape_img": "classify",
    "bibliometrix_reference_cleaner": "analyze",
    "game_of_life": "run",
    "ellipses": "simulate",
    "happy_prime": "check",
}
PAGES = {
    "home": "0_home.py",
    "landscape_img": "1_landscape_img.py",
    "wnba_success": "2_wnba_success.py",
    "data_platform": "3_data_platform.py",
    "game_of_life": "4_game_of_life.py",
    "ellipses": "5_ellipses.py",
    "happy_prime": "6_happy_prime.py",
    "bibliometrix_reference_cleaner": "8_bibliometrix_reference_cleaner.py",
}


class EventContext(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: UUID
    visitor_id: UUID
    action_id: UUID


class PublicEvent(EventContext):
    page: Literal[
        "home",
        "work",
        "stack",
        "notes",
        "lab",
        "about",
        "landscape_img",
        "wnba_success",
        "data_platform",
        "game_of_life",
        "ellipses",
        "happy_prime",
        "bibliometrix_reference_cleaner",
    ]
    event: Literal["page_view", "submission"]

    @model_validator(mode="after")
    def known_form(self):
        if self.event == "submission" and self.page not in FORMS:
            raise ValueError("Invalid form")
        return self


@dataclass
class Session:
    start: datetime
    seen: OrderedDict = field(default_factory=OrderedDict)
    pages: set[str] = field(default_factory=set)
    count: int = 0
    submissions: int = 0
    recent_predictions: OrderedDict = field(default_factory=OrderedDict)


class Recorder:
    """Limit memory and serialize snapshots so a slower write cannot undo newer activity."""

    def __init__(self, write):
        self.write = write
        self.sessions = OrderedDict()
        self.lock = Lock()

    def record(self, context, slug, form=None, fields=None):
        sid, vid, action = (
            context.session_id.hex,
            "v_" + context.visitor_id.hex,
            context.action_id.hex,
        )
        with self.lock:
            now = datetime.now(timezone.utc)
            ts = now.isoformat()
            version = os.getenv("APP_VERSION", "dev")
            session = self.sessions.setdefault(sid, Session(now))
            self.sessions.move_to_end(sid)
            if len(self.sessions) > 2048:
                self.sessions.popitem(last=False)
            if action in session.seen:
                return
            session.seen[action] = True
            if len(session.seen) > 256:
                session.seen.popitem(last=False)
            if slug == "wnba_success" and form == "predict":
                # Preserve the original two-second repeat window even when
                # the user presses Predict twice with separate action IDs.
                key = tuple(sorted((fields or {}).items()))
                previous = session.recent_predictions.get(key)
                if previous and (now - previous).total_seconds() <= 2:
                    return
                session.recent_predictions[key] = now
                session.recent_predictions.move_to_end(key)
                if len(session.recent_predictions) > 16:
                    session.recent_predictions.popitem(last=False)
            page = slug if form else PAGES.get(slug, slug)
            events = []

            def add(kind, payload, **ids):
                events.append(
                    dict(
                        ts_utc=ts,
                        session_id=sid,
                        visitor_id=vid,
                        page=page,
                        page_slug=page,
                        event_name=kind,
                        event_type=kind,
                        app_version=version,
                        duration_ms=None,
                        payload=payload,
                        **ids,
                    )
                )

            if not session.count:
                add("session_start", {})
            if form:
                session.submissions += 1
                add(
                    "submission",
                    dict(
                        form_id=form,
                        submission_index=session.submissions,
                        submission_id=action,
                        submitted_at=ts,
                        page_slug=slug,
                        visitor_id=vid,
                        fields=fields or {},
                        tags={"feature": form},
                    ),
                    submission_id=action,
                    trace_id=action,
                )
            else:
                session.pages.add(page)
                add("page_view", {})
            session.count += len(events)
            snapshot = dict(
                ts_utc=ts,
                date=ts[:10],
                session_id=sid,
                visitor_id=vid,
                pages_visited=",".join(sorted(session.pages)),
                event_count=session.count,
                error_count=0,
                total_runtime_ms=int((now - session.start).total_seconds() * 1000),
                app_version=version,
                last_page=page,
            )
            self.write(events, snapshot, now, action)


def encode(events, snapshot, now, action):
    import duckdb

    sid = snapshot["session_id"]
    lines = "".join(json.dumps(event) + "\n" for event in events)
    yield (
        paths.telemetry_events_key(sid, now, action),
        gzip.compress(lines.encode()),
        "application/x-ndjson",
    )
    with (
        TemporaryDirectory() as directory,
        duckdb.connect(":memory:", config={"threads": 1}) as db,
    ):
        target = Path(directory) / "snapshot.parquet"
        columns = ", ".join(f"? as {name}" for name in snapshot)
        db.sql("select " + columns, params=list(snapshot.values())).write_parquet(
            str(target)
        )
        yield (
            paths.telemetry_sessions_key(sid, now),
            target.read_bytes(),
            "application/x-parquet",
        )


@lru_cache(maxsize=1)
def recorder():
    # Explicit environment-only configuration. Never consult Streamlit secrets.
    cfg = StorageConfig(
        "r2",
        os.environ["R2_BUCKET"],
        os.getenv("R2_REGION", "auto"),
        os.environ["R2_ENDPOINT"],
        os.environ["R2_ACCESS_KEY_ID"],
        os.environ["R2_SECRET_ACCESS_KEY"],
    )
    client = get_client(cfg)

    def write(*args):
        for key, body, mime in encode(*args):
            extra = {"ContentEncoding": "gzip"} if key.endswith(".gz") else {}
            client.put_object(
                Bucket=cfg.bucket, Key=key, Body=body, ContentType=mime, **extra
            )

    return Recorder(write)


def record(*args):
    if os.getenv("DATABUILDS_TELEMETRY") != "r2" or os.getenv(
        "LOGGING_ENABLED", "true"
    ).lower() not in ("1", "true", "yes"):
        return
    try:
        # lru_cache alone can construct two recorders during cold start.
        with _init_lock:
            sink = recorder()
        sink.record(*args)
    except Exception:
        logger.warning("Telemetry write failed")


@router.post(
    "/events",
    operation_id="record_public_event",
    responses=error_responses(),
    status_code=204,
)
def event(data: PublicEvent, tasks: BackgroundTasks):
    form = FORMS[data.page] if data.event == "submission" else None
    tasks.add_task(record, data, data.page, form)
