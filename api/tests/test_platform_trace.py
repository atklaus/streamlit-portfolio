"""The public tour must always match the actual local transformation outputs."""

import json

from api import telemetry
from scripts.generate_platform_trace import OUTPUT, generate


def test_synthetic_trace_is_current_and_self_contained(monkeypatch):
    def forbid_sink():
        raise AssertionError("The offline tour must not create a storage client")

    monkeypatch.setattr(telemetry, "recorder", forbid_sink)
    monkeypatch.setenv("APP_VERSION", "PRIVATE")
    content = generate()
    assert content == OUTPUT.read_text()
    for forbidden in (
        "PRIVATE",
        "payload_json",
        "visitor_id",
        "session_id",
        "fields",
        "s3://",
        "player",
        "college",
        "Example",
    ):
        assert forbidden not in content


def test_same_visitor_two_submissions_or_one_replayed_record():
    traces = json.loads(OUTPUT.read_text())
    for variant, ids, keys in (
        ("replay", ["A", "A"], ["A"]),
        ("distinct", ["A", "B"], ["A", "B"]),
    ):
        output = traces[variant]
        assert output["event"]["ts_utc"] == output["parquet"]["ts"]
        assert (
            output["parquet"]["page_id"]
            == output["staged"]["page_slug"]
            == "wnba_success"
        )
        assert output["staged"]["occurred_at"] == "2026-01-08 12:00:00"
        assert output["ids"] == ids and output["keys"] == keys
        assert output["daily"]["submissions_count"] == len(keys)
        assert output["daily"]["unique_visitors_count"] == 1
        assert output["violations"] == 0
        assert output["session"] == {
            "sessions": 1,
            "sessions_source": "session_snapshots",
        }
        assert output["fallback"] == {"sessions": 1, "sessions_source": "events"}
        assert (output["delta"], output["fallbackDelta"]) == (0, -1)
