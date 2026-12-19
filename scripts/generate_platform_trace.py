"""Build the public, synthetic tour with api/.venv/bin/python -m scripts.generate_platform_trace.

There is no input argument, network sink or catalog connection. Only reviewed
projections can leave the temporary directory. Never use a production export.
"""

from datetime import datetime, timezone
import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch
from uuid import UUID

import duckdb
from jinja2 import Environment, StrictUndefined
import pandas as pd

from api import telemetry
from lib.telemetry.schema import EVENT_COLUMNS, normalize_event
from scripts.generate_lineage import OUTPUT as LINEAGE, PROJECT, PUBLIC, source_digest

OUTPUT = LINEAGE.with_name("platformTrace.generated.json")
MODELS = PROJECT / "models"
# These four tables have no documented columns in the dbt parse. Add only
# reviewed fields we can check by running the SQL with our local inputs.
SUPPLEMENT = {
    "website_events": ("ts", "event_name", "page_id", "submission_id"),
    "website_sessions": ("ts_utc", "event_count", "last_page"),
    "fct_errors_daily": ("date", "errors"),
    "fct_pageviews_daily": ("date", "pageviews"),
}
# Never publish raw model SQL or relation names from an adapter. These reviewed
# excerpts are checked against source below, ignoring formatting only.
EXCERPTS = {
    "stg_website_events": "cast(ts as timestamp) as occurred_at",
    "stg_website_sessions": "coalesce(started_at, ts_utc) as started_at",
    "fct_errors_daily": "where event_name = 'error'\ngroup by date",
    "fct_pageviews_daily": "where event_name = 'page_view'\ngroup by date",
    "fct_sessions_daily": (
        "coalesce(\n  s.active_sessions_from_snapshots,\n"
        "  e.active_sessions_from_events, 0\n) as sessions"
    ),
    "fct_sessions_daily_comparison": (
        "coalesce(s.active_sessions_from_snapshots, 0)\n"
        "  - coalesce(e.active_sessions_from_events, 0) as sessions_delta"
    ),
    "telemetry_submissions": (
        "row_number() over (\n  partition by dedupe_key\n"
        "  order by ingested_at desc nulls last, source_file desc, event_id desc\n"
        ") as dedupe_rank\n\n…\nfrom ranked\nwhere dedupe_rank = 1"
    ),
    "telemetry_submission_daily": (
        "cast(submitted_at as date) as date,\npage_slug,\ncount(*) as submissions_count"
    ),
    "dbg_telemetry_source_latest_files": "from events_ranked\nwhere rn <= 20",
}


# Hand-reviewed direct expressions only. Keep this sparse. A shared column name
# or a table dependency alone says nothing about the origin of a field.
FIELD_INPUTS = {
    "stg_website_events": {
        "occurred_at": ("website_events", "ts", "cast(ts as timestamp) as occurred_at"),
    },
    "stg_website_sessions": {
        "snapshot_at": ("website_sessions", "ts_utc", "ts_utc as snapshot_at"),
        "started_at": (
            "website_sessions",
            "ts_utc",
            "coalesce(started_at, ts_utc) as started_at",
        ),
    },
    "telemetry_submissions": {
        "page_slug": (
            "stg_website_events",
            "page_slug",
            "coalesce(nullif(trim(page_slug), ''), 'unknown') as page_slug",
        ),
    },
    "telemetry_submission_daily": {
        "date": (
            "telemetry_submissions",
            "submitted_at",
            "cast(submitted_at as date) as date",
        ),
        "page_slug": (
            "telemetry_submissions",
            "page_slug",
            "page_slug, count(*) as submissions_count",
        ),
    },
}


def fixture(directory: Path, replay: bool):
    """Capture real serializer output in memory. Fake a duplicate *after* recording."""
    records = []
    snapshot = directory / "snapshot.parquet"
    events = directory / "events.parquet"

    def capture(*args):
        for _, body, mime in telemetry.encode(*args):
            if mime == "application/x-parquet":
                snapshot.write_bytes(body)
            else:
                records.extend(map(json.loads, gzip.decompress(body).splitlines()))

    sink = telemetry.Recorder(capture)
    with patch.object(telemetry, "datetime") as clock:
        for index in range(1 if replay else 2):
            clock.now.return_value = datetime(
                2026, 1, 8, 12, 0, 10 * index, tzinfo=timezone.utc
            )
            context = telemetry.EventContext(
                session_id=UUID(int=10),
                visitor_id=UUID(int=20),
                action_id=UUID(int=index + 1),
            )
            sink.record(
                context,
                "wnba_success",
                "predict",
                {
                    "player": "Example",
                    "college": "Sample",
                    "season": 2023,
                    "offline_mode": True,
                    "data_source": "offline",
                },
            )
    if replay:
        records.append(records[-1])
    rows = [normalize_event(row) for row in records]
    with duckdb.connect(":memory:") as db:
        db.from_df(pd.DataFrame(rows, columns=EVENT_COLUMNS)).write_parquet(str(events))
        for source, path in (
            ("website_events", events),
            ("website_sessions", snapshot),
        ):
            # A local stand-in for Iceberg's file metadata and partition date.
            partition = (
                ", date '2026-01-08' as date" if source == "website_events" else ""
            )
            db.execute(
                f"create table {source} as select *{partition}, "
                "'fixture' as source_file, timestamp '2026-01-09' as ingested_at "
                "from read_parquet(?)",
                [str(path)],
            )
        render_models(db)
        types = {}
        for node, (_, _, _, columns) in PUBLIC.items():
            name = node.split(".")[-1]
            relation = db.table(name)
            schema = dict(zip(relation.columns, map(str, relation.types)))
            types[name] = {col: schema[col] for col in columns or SUPPLEMENT[name]}

        def one(sql):
            result = db.sql(sql)
            return dict(zip(result.columns, result.fetchone()))

        def aliases(table, column):
            # Emit only letters for the two synthetic action IDs. Unrecognized IDs fail closed.
            labels = {UUID(int=1).hex: "A", UUID(int=2).hex: "B"}
            ids = db.sql(
                f"select {column} from {table} where event_name='submission' order by {column}"
            ).fetchall()
            return [labels[key] for (key,) in ids]

        raw = records[1]
        trace = {
            "event": {
                "page_slug": raw["page_slug"],
                "event_name": raw["event_name"],
                "ts_utc": raw["ts_utc"],
                "payload.submission_index": raw["payload"]["submission_index"],
            },
            "parquet": one(
                "select page_id, event_name, ts from website_events where event_name='submission' order by ts limit 1"
            ),
            "staged": one(
                "select page_slug, event_name, occurred_at, submission_number_in_session from stg_website_events where event_name='submission' order by occurred_at limit 1"
            ),
            "ids": aliases("stg_website_events", "submission_id"),
            "keys": aliases("telemetry_submissions", "dedupe_key"),
            "daily": one(
                "select date, page_slug, submissions_count, unique_visitors_count from telemetry_submission_daily"
            ),
            "session": one("select sessions, sessions_source from fct_sessions_daily"),
            "delta": db.sql(
                "select sessions_delta from fct_sessions_daily_comparison"
            ).fetchone()[0],
            "violations": db.sql("""
                select count(*) from (
                    select dedupe_key from telemetry_submissions
                    group by dedupe_key having dedupe_key is null or count(*) > 1
                )
            """).fetchone()[0],
        }
        db.execute("delete from website_sessions")
        render_models(db)
        trace["fallback"] = one(
            "select sessions, sessions_source from fct_sessions_daily"
        )
        trace["fallbackDelta"] = db.sql(
            "select sessions_delta from fct_sessions_daily_comparison"
        ).fetchone()[0]
        return types, trace


def render_models(db):
    env = Environment(extensions=["jinja2.ext.do"], undefined=StrictUndefined)
    adapter = SimpleNamespace(
        get_relation=lambda **kw: kw["identifier"],
        get_columns_in_relation=lambda table: [
            SimpleNamespace(name=c) for c in db.table(table).columns
        ],
    )
    for name, excerpt in EXCERPTS.items():
        template = next(MODELS.rglob(name + ".sql")).read_text()
        if any(
            "".join(part.split()) not in "".join(template.split())
            for part in excerpt.split("…")
        ):
            raise ValueError(f"Review SQL excerpt for {name}")
        sql = env.from_string(template).render(
            config=lambda **kw: "",
            target=dict(name="iceberg"),
            execute=True,
            adapter=adapter,
            source=lambda group, name: name,
            ref=lambda name: name,
        )
        for parent, _, expression in FIELD_INPUTS.get(name, {}).values():
            if f"from {parent}" not in sql or "".join(
                expression.split()
            ) not in "".join(sql.split()):
                raise ValueError(f"Review field inputs for {name}")
        db.execute(f"create or replace table {name} as " + sql)


def generate():
    with TemporaryDirectory() as directory:
        types, replay = fixture(Path(directory), True)
        _, distinct = fixture(Path(directory), False)
    return (
        json.dumps(
            dict(
                sourceDigest=source_digest(),
                types=types,
                excerpts=EXCERPTS,
                inputs={
                    model: {
                        target: dict(model=parent, column=source)
                        for target, (parent, source, _) in columns.items()
                    }
                    for model, columns in FIELD_INPUTS.items()
                },
                replay=replay,
                distinct=distinct,
            ),
            default=str,
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    OUTPUT.write_text(generate())
