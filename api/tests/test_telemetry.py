from concurrent.futures import ThreadPoolExecutor
import gzip
import json
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import duckdb
from fastapi.testclient import TestClient
from jinja2 import Environment, StrictUndefined
import pandas as pd

from api.main import app
from api import telemetry
from lib.telemetry.schema import normalize_event, EVENT_COLUMNS

client = TestClient(app)
EVENTS = "/api/v1/events"


def context():
    return dict(session_id=uuid4().hex, visitor_id=uuid4().hex, action_id=uuid4().hex)


def test_no_logging_by_default_or_arbitrary_fields(monkeypatch, caplog):
    calls = []
    monkeypatch.setattr(telemetry, "recorder", lambda: calls.append(True))
    monkeypatch.delenv("DATABUILDS_TELEMETRY", raising=False)
    data = dict(context(), page="home", event="page_view")
    assert client.post(EVENTS, json=data).status_code == 204
    assert not calls
    monkeypatch.setenv("DATABUILDS_TELEMETRY", "r2")
    for extra in (
        dict(fields={"file": "PRIVATE"}),
        dict(page="PRIVATE"),
        dict(event="submission"),
    ):
        response = client.post(EVENTS, json={**data, **extra})
        assert response.status_code == 422 and "PRIVATE" not in response.text
    assert not calls
    assert client.get(EVENTS).status_code == 405
    assert client.get("/api/v1/analytics").status_code == 404
    assert (
        client.post(
            "/api/v1/landscape/classify",
            headers={"content-type": "application/octet-stream"},
            content=b"PRIVATE",
        ).status_code
        == 422
    )
    assert "PRIVATE" not in caplog.text


def test_overlapping_retries_and_failed_sink(monkeypatch, caplog):
    records = []
    sink = telemetry.Recorder(lambda events, *_: records.extend(events))
    monkeypatch.setattr(telemetry, "recorder", lambda: sink)
    monkeypatch.setenv("DATABUILDS_TELEMETRY", "r2")
    monkeypatch.setenv("LOGGING_ENABLED", "true")
    data = dict(context(), page="landscape_img", event="submission")
    with ThreadPoolExecutor(4) as pool:
        assert (
            list(
                pool.map(
                    lambda _: client.post(EVENTS, json=data).status_code, range(12)
                )
            )
            == [204] * 12
        )
    assert [item["event_name"] for item in records] == ["session_start", "submission"]
    assert records[1]["payload"]["fields"] == {}

    def fail(*args):
        raise IOError("PRIVATE")

    sink.write = fail
    assert (
        client.post(EVENTS, json={**data, "action_id": uuid4().hex}).status_code == 204
    )
    assert "Telemetry write failed" in caplog.text and "PRIVATE" not in caplog.text


def test_actual_storage_formats_and_dbt_models(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABUILDS_TELEMETRY", "r2")
    monkeypatch.setenv("LOGGING_ENABLED", "true")
    objects = {}

    def write(*args):
        for key, body, _ in telemetry.encode(*args):
            objects[key] = body

    recorder = telemetry.Recorder(write)
    monkeypatch.setattr(telemetry, "recorder", lambda: recorder)
    ctx = context()
    assert (
        client.post(
            EVENTS, json=dict(ctx, page="wnba_success", event="page_view")
        ).status_code
        == 204
    )
    ctx["action_id"] = uuid4().hex
    request = dict(
        source="sample",
        college="UConn",
        player="Breanna Stewart",
        season=2023,
        tracking=ctx,
    )
    for _ in range(2):
        assert client.post("/api/v1/wnba/predict", json=request).status_code == 200
    assert len(objects) == 3
    records = []
    snapshot = tmp_path / "snapshot.parquet"
    for key, body in objects.items():
        if key.startswith("telemetry/events/date="):
            for line in gzip.decompress(body).splitlines():
                row = normalize_event(json.loads(line))
                assert set(row) == set(EVENT_COLUMNS)
                records.append(
                    dict(
                        row, date=row["ts"][:10], source_file=key, ingested_at=row["ts"]
                    )
                )
        else:
            assert key.startswith("telemetry/sessions/date=")
            snapshot.write_bytes(body)
    assert [r["event_name"] for r in records] == [
        "session_start",
        "page_view",
        "submission",
    ]
    with duckdb.connect(":memory:") as db:
        db.register("website_events", pd.DataFrame(records))
        db.execute(
            "create table website_sessions as select *, 'snapshot' as source_file, ts_utc as ingested_at from read_parquet(?)",
            [str(snapshot)],
        )
        assert db.sql("select event_count from website_sessions").fetchone() == (3,)
        # Run the repository SQL with local sources instead of attaching the remote catalog.
        jinja = Environment(extensions=["jinja2.ext.do"], undefined=StrictUndefined)
        adapter = SimpleNamespace(
            get_relation=lambda **kw: kw["identifier"],
            get_columns_in_relation=lambda table: [
                SimpleNamespace(name=c) for c in db.table(table).columns
            ],
        )
        root = Path(__file__).resolve().parents[2] / "analytics/dbt/models"
        for model in (
            "stg_website_events",
            "stg_website_sessions",
            "telemetry_submissions",
            "telemetry_submission_daily",
            "fct_sessions_daily",
            "fct_sessions_daily_comparison",
        ):
            template = jinja.from_string(next(root.rglob(model + ".sql")).read_text())
            sql = template.render(
                config=lambda **kw: "",
                target=dict(name="iceberg"),
                execute=True,
                adapter=adapter,
                source=lambda group, name: name,
                ref=lambda name: name,
            )
            db.execute(f"create table {model} as " + sql)
        assert db.sql(
            "select submissions_count,unique_visitors_count from telemetry_submission_daily"
        ).fetchone() == (1, 1)
        assert db.sql(
            "select sessions,sessions_source from fct_sessions_daily"
        ).fetchone() == (1, "session_snapshots")
        assert db.sql(
            "select sessions_delta from fct_sessions_daily_comparison"
        ).fetchone() == (0,)
        assert db.sql(
            "select submission_number_in_session,fields->>'player' from telemetry_submissions"
        ).fetchone() == (1, "Breanna Stewart")


def test_prediction_repeat_window_and_distinct_actions():
    from datetime import timedelta

    events = []
    sink = telemetry.Recorder(lambda records, *_: events.extend(records))
    fields = dict(player="Breanna Stewart", college="UConn", season=2023)
    data = context()

    def predict(player):
        ctx = telemetry.EventContext(**dict(data, action_id=uuid4().hex))
        sink.record(ctx, "wnba_success", "predict", dict(fields, player=player))

    predict("Breanna Stewart")
    predict("Breanna Stewart")
    predict("Paige Bueckers")
    assert [event["event_name"] for event in events] == [
        "session_start",
        "submission",
        "submission",
    ]
    assert events[0]["visitor_id"] == "v_" + data["visitor_id"]
    recent = sink.sessions[data["session_id"]].recent_predictions
    recent[tuple(sorted(fields.items()))] -= timedelta(seconds=3)
    predict("Breanna Stewart")
    assert events[-1]["payload"]["submission_index"] == 3
