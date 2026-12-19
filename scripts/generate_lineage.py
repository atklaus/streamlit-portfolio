"""Export a deliberately narrow, public source-code lineage snapshot from dbt parse.

No manifest, SQL, paths, metadata, relation names, actual data, or test results are
published. Explicitly add new public models/columns to the reviewed allowlist.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT / "analytics/dbt"
OUTPUT = ROOT / "web/src/content/lineage.generated.ts"

# Public descriptions are editorial, not copied from arbitrary manifest fields.
PUBLIC = {
    "source.portfolio_analytics.raw.website_events": ("Events", "source", "The raw Iceberg table holds individual events, like viewing a page or trying a model.", ()),
    "source.portfolio_analytics.raw.website_sessions": ("Sessions", "source", "Each snapshot in this Iceberg table describes a visit at a point in time. A single visit can have several snapshots.", ()),
    "model.portfolio_analytics.stg_website_events": ("stg_website_events", "staging", "This table puts timestamps and submission details in consistent columns, even when the original events used different formats.", ("occurred_at", "event_name", "page_slug", "submission_id", "submitted_at")),
    "model.portfolio_analytics.stg_website_sessions": ("stg_website_sessions", "staging", "This table brings older and newer session snapshots into the same format. For example, if a start time is missing, it uses the snapshot time.", ("page_slug", "started_at", "ended_at", "snapshot_at")),
    "model.portfolio_analytics.fct_errors_daily": ("fct_errors_daily", "marts", "This table counts the error events recorded each day. It can only count errors that made it into the event data.", ()),
    "model.portfolio_analytics.fct_pageviews_daily": ("fct_pageviews_daily", "marts", "This table counts page views by day. Visiting three pages during one session adds three views.", ()),
    "model.portfolio_analytics.fct_sessions_daily": ("fct_sessions_daily", "marts", "I count each session once per day using snapshots. If a day has no snapshots, I use the sessions in the events recorded that day instead. The sessions_source column tells you which count I used.", ("date", "sessions", "active_sessions_from_snapshots", "active_sessions_from_events", "sessions_source")),
    "model.portfolio_analytics.fct_sessions_daily_comparison": ("fct_sessions_daily_comparison", "marts", "Here I compare the daily counts from snapshots and events. A positive sessions_delta means the snapshots counted more sessions.", ("date", "active_sessions_from_snapshots", "active_sessions_from_events", "sessions_delta", "pct_delta_vs_events")),
    "model.portfolio_analytics.telemetry_submissions": ("telemetry_submissions", "marts", "This table keeps one copy of each submission. If the submission ID is missing, it checks the session, page, time and submitted fields together.", ("event_name", "submitted_at", "page_slug", "submission_number_in_session", "dedupe_key")),
    "model.portfolio_analytics.telemetry_submission_daily": ("telemetry_submission_daily", "marts", "For each page and day, I count submissions after removing duplicates. I also count distinct visitors when a visitor ID is available.", ("date", "page_slug", "submissions_count", "unique_visitors_count")),
    "model.portfolio_analytics.dbg_telemetry_source_latest_files": ("dbg_telemetry_source_latest_files", "debug", "I use row counts and timestamps to check the 20 most recently loaded files for each source. This map only shows which columns I use.", ("dataset", "row_count", "max_occurred_at", "max_ingested_at")),
}


def source_digest(project: Path = PROJECT) -> str:
    paths = sorted([project / "dbt_project.yml", *project.glob("models/**/*.sql"),
                    *project.glob("models/**/*.yml"), *project.glob("macros/**/*.sql")])
    digest = hashlib.sha256()
    for path in paths:
        digest.update(path.relative_to(project).as_posix().encode() + b"\0" + path.read_bytes() + b"\0")
    return digest.hexdigest()


def export(manifest: dict, revision: str) -> dict:
    records = {**manifest["nodes"], **manifest["sources"]}
    missing = PUBLIC.keys() - records.keys()
    if missing:
        raise ValueError(f"Missing public nodes: {sorted(missing)}")
    nodes, edges = [], []
    for id, (label, group, description, columns) in PUBLIC.items():
        node = records[id]
        parents = node.get("depends_on", {}).get("nodes", [])
        unreviewed = set(parents) - PUBLIC.keys()
        if unreviewed:
            raise ValueError(f"Unreviewed dependencies for {id}: {sorted(unreviewed)}")
        actual_columns = node.get("columns", {})
        if set(columns) - actual_columns.keys():
            raise ValueError(f"Documented columns changed for {id}")
        nodes.append({"id": id, "label": label, "group": group,
                      "description": description, "columns": list(columns)})
        edges.extend({"from": parent, "to": id} for parent in sorted(parents))
    return {"kind": "dbt-source-snapshot", "sourceDigest": revision,
            "generatedAt": manifest["metadata"]["generated_at"], "nodes": nodes, "edges": edges}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    result = export(json.loads(args.manifest.read_text()), source_digest())
    args.output.write_text("// Generated by scripts/generate_lineage.py; do not edit.\n"
                           "export const lineage = " + json.dumps(result, indent=2) + ";\n")


if __name__ == "__main__":
    main()
