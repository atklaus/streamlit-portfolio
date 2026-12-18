import json
from scripts.generate_lineage import PUBLIC, export, source_digest


def manifest():
    records = {
        id: {"columns": {col: {"description": "PRIVATE"} for col in cols},
             "compiled_code": "PRIVATE", "relation_name": "PRIVATE", "meta": {"secret": "PRIVATE"},
             "depends_on": {"nodes": []}}
        for id, (_, _, _, cols) in PUBLIC.items()
    }
    source, staging = list(PUBLIC)[0], list(PUBLIC)[2]
    records[staging]["depends_on"]["nodes"] = [source]
    return {"nodes": {k: v for k, v in records.items() if k.startswith("model.")},
            "sources": {k: v for k, v in records.items() if k.startswith("source.")},
            "metadata": {"generated_at": "2026-12-17T00:00:00Z", "secret": "PRIVATE"}}


def test_export_uses_only_reviewed_fields():
    output = export(manifest(), source_digest())
    assert len(output["nodes"]) == len(PUBLIC)
    assert len(output["edges"]) == 1
    assert "PRIVATE" not in json.dumps(output)
    assert set(output) == {"kind", "sourceDigest", "generatedAt", "nodes", "edges"}


def test_export_rejects_unreviewed_dependency():
    import pytest
    data = manifest()
    next(iter(data["nodes"].values()))["depends_on"]["nodes"].append("model.private.secret")
    with pytest.raises(ValueError, match="Unreviewed"):
        export(data, source_digest())


def test_checked_in_snapshot_matches_dbt_source_revision():
    from scripts.generate_lineage import OUTPUT
    content = OUTPUT.read_text()
    snapshot = json.loads(content.split("export const lineage = ", 1)[1].rstrip(";\n"))
    assert snapshot["sourceDigest"] == source_digest(), "Regenerate from dbt parse --target iceberg"
    assert {node["id"] for node in snapshot["nodes"]} == PUBLIC.keys()
    ids = set(PUBLIC)
    assert snapshot["edges"]
    assert all(edge["from"] in ids and edge["to"] in ids for edge in snapshot["edges"])
