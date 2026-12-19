import base64
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient

from api.main import app
from projects.bibclean.apply.scopus_apply import apply_mapping_to_scopus
from projects.bibclean.canonicalize import canonicalize_references
from projects.bibclean.io.scopus_csv import extract_scopus_references, load_scopus_csv

FIXTURES = Path(__file__).resolve().parents[2] / "projects/bibclean/fixtures"
ANALYZE = "/api/v1/cleaner/analyze"
EXPORT = "/api/v1/cleaner/export"


def test_sample_and_upload_produce_identical_scopus_bytes():
    with TestClient(app) as client:
        body = {"sample": "scopus"}
        result = client.post(ANALYZE, json=body).json()
        export = client.post(
            EXPORT,
            json={**body, "operation_id": result["operation_id"], "approved": []},
        ).json()
        encoded = base64.b64encode(
            (FIXTURES / "scopus_sample.csv").read_bytes()
        ).decode()
        upload = {"files": [{"suffix": ".csv", "content": encoded}]}
        analysis = client.post(ANALYZE, json=upload).json()
        assert analysis == result
        df, col = load_scopus_csv(str(FIXTURES / "scopus_sample.csv"))
        _, _, mapping = canonicalize_references(extract_scopus_references(df, col))
        expected = apply_mapping_to_scopus(df, col, mapping).to_csv(index=False)
        assert export["exports"][0]["text"].encode() == expected.encode()


def test_wos_and_merge_export():
    with TestClient(app) as client:
        for sample, mode, filename in [
            ("wos", "clean", "references_cleaned.txt"),
            ("both", "merge", "merged_cleaned.csv"),
        ]:
            body = {"sample": sample, "mode": mode}
            result = client.post(ANALYZE, json=body)
            assert result.status_code == 200
            output = client.post(
                EXPORT,
                json={
                    **body,
                    "operation_id": result.json()["operation_id"],
                    "approved": [],
                },
            )
            assert output.status_code == 200
            assert output.json()["exports"][0]["filename"] == filename
            assert output.json()["exports"][0]["text"]


def test_reviews_require_current_operation_and_valid_pairs():
    with TestClient(app) as client:
        body = {
            "sample": "scopus",
            "options": {"auto_merge_threshold": 100, "review_threshold": 0},
        }
        result = client.post(ANALYZE, json=body).json()
        assert result["pairs"]
        op = result["operation_id"]
        assert (
            client.post(
                EXPORT, json={**body, "operation_id": "0" * 64, "approved": []}
            ).status_code
            == 422
        )
        assert (
            client.post(
                EXPORT, json={**body, "operation_id": op, "approved": ["unknown"]}
            ).status_code
            == 422
        )
        result = client.post(
            EXPORT,
            json={**body, "operation_id": op, "approved": [result["pairs"][0]["id"]]},
        )
        assert result.status_code == 200
        assert '"approved_review_pairs": 1' in result.json()["exports"][-1]["text"]


def test_zero_threshold_and_concurrent_options():
    def analyze(threshold):
        with TestClient(app) as client:
            res = client.post(
                ANALYZE,
                json={
                    "sample": "scopus",
                    "options": {
                        "auto_merge_threshold": threshold,
                        "review_threshold": 0,
                    },
                },
            )
            assert res.status_code == 200
            return res.json()

    with ThreadPoolExecutor(2) as pool:
        low, high = list(pool.map(analyze, [0, 100]))
    assert low["operation_id"] != high["operation_id"]
    assert low["summary"]["clusters"] < high["summary"]["clusters"]
    assert analyze(0) == low


def test_upload_and_validation_limits():
    with TestClient(app) as client:
        assert (
            client.post(ANALYZE, content="x" * (3 * 1024 * 1024 + 1)).status_code == 413
        )
        response = client.post(
            ANALYZE, json={"files": [{"suffix": ".pdf", "content": "PRIVATE_UPLOAD"}]}
        )
        assert response.status_code == 422
        assert "PRIVATE_UPLOAD" not in response.text


def upload(suffix, text):
    return {"suffix": suffix, "content": base64.b64encode(text.encode()).decode()}


def test_continuations_end_marker_dedup_and_final_mapping():
    text = """FN Clarivate Web of Science
VR 1.0
PT J
TI A title
   spanning two lines
AU Sample, A
   Example, E
CR Smith 2021 DOI 10.1234/article
   Smith 2021 DOI 10.1234/article
   Other 2018
ER
EF
"""
    body = {
        "files": [upload(".txt", text)],
        "options": {"deduplicate": True, "verbose": True},
    }
    with TestClient(app) as client:
        data = client.post(ANALYZE, json=body).json()
        assert data["sources"] == [
            {"format": "wos_plaintext", "documents": 1, "references": 3}
        ]
        assert len(data["mapping"]) == 2
        result = client.post(
            EXPORT, json={**body, "approved": [], "operation_id": data["operation_id"]}
        ).json()
        output = result["exports"][0]["text"]
        assert output.count("CR Smith") == 1 and "CR Other" in output
        assert "TI A title spanning two lines" in output
        assert output.endswith("ER\nEF\n")


def test_document_dedup_in_both_orders_and_sample_mapping():
    docs = [
        upload(
            ".csv",
            "Authors,Title,Year,DOI,References\nSmith,Reference study,2018,"
            + doi
            + ",Smith 2010\n",
        )
        for doi in ("", "10.1234/paper")
    ]
    with TestClient(app) as client:
        for files in [docs, docs[::-1]]:
            body = {"mode": "merge", "files": files, "options": {"deduplicate": True}}
            data = client.post(ANALYZE, json=body).json()
            assert data["summary"]["canonical_documents"] == 1
            cleaned = client.post(
                EXPORT,
                json={**body, "approved": [], "operation_id": data["operation_id"]},
            ).json()["exports"][0]["text"]
            assert cleaned.count("Smith 2010") == 1 and "10.1234/paper" in cleaned
        sample = {"mode": "merge", "sample": "both"}
        data = client.post(ANALYZE, json=sample).json()
        assert (
            data["summary"]["documents"] == 9
            and data["summary"]["canonical_documents"] == 6
        )
        output = client.post(
            EXPORT,
            json={**sample, "approved": [], "operation_id": data["operation_id"]},
        ).json()["exports"]
        assert (
            output[1]["text"]
            == (FIXTURES / "bibclean_demo/document_mapping.csv").read_text()
        )


def test_advanced_matching_is_request_local_and_has_effect():
    from projects.bibclean import config

    files = [
        upload(
            ".csv",
            "Title,References\nPaper,Smith 2010 V12 P123 apples; Smith 2010 V12 P123 oranges\n",
        )
    ]

    def analyze(enabled):
        with TestClient(app) as client:
            opts = dict(
                enable_structured_override=enabled,
                enable_initials_normalization=enabled,
                journal_match_bonus=0 if enabled else 10,
                boilerplate_tokens=[],
                max_candidates_per_ref=200,
                verbose=True,
                auto_merge_threshold=97,
                review_threshold=0,
            )
            return client.post(ANALYZE, json=dict(files=files, options=opts)).json()

    with ThreadPoolExecutor(2) as pool:
        rows = list(pool.map(analyze, [True, False] * 5))
    assert [r["summary"]["clusters"] for r in rows] == [1, 2] * 5
    assert rows[::2] == [rows[0]] * 5 and rows[1::2] == [rows[1]] * 5
    assert config.journal_match_bonus == 3 and config.enable_structured_override


def test_review_kept_unsure_and_transitive_conflicts():
    body = {
        "files": [
            upload(
                ".csv",
                "References\nSmith 2001 apple; Smith 2001 berry; Smith 2001 lemon\n",
            )
        ],
        "options": {
            "auto_merge_threshold": 100,
            "review_threshold": 0,
            "verbose": True,
        },
    }
    with TestClient(app) as client:
        data = client.post(ANALYZE, json=body).json()
        a, b, c = [pair["id"] for pair in data["pairs"]]
        export = dict(body, operation_id=data["operation_id"], approved=[a], kept=[b])
        output = client.post(EXPORT, json=export).json()
        assert len({row["cluster_id"] for row in output["mapping"]}) == 2
        assert all(
            action in output["exports"][-2]["text"]
            for action in ("merge", "keep", "unsure")
        )
        assert (
            client.post(EXPORT, json=dict(export, approved=[a, c])).status_code == 422
        )


def test_streamlit_ui_thresholds_match_both_sample_workflows():
    with TestClient(app) as client:
        for name, docs, refs, clusters in (("scopus", 5, 19, 14), ("wos", 4, 16, 11)):
            data = client.post(
                ANALYZE,
                json={
                    "sample": name,
                    "options": {"auto_merge_threshold": 85, "review_threshold": 85},
                },
            ).json()["summary"]
            assert (data["documents"], data["references"], data["clusters"]) == (
                docs,
                refs,
                clusters,
            )
            assert data["merged_clusters"] == 5


def test_expanded_header_limit_and_no_references():
    with TestClient(app) as client:
        header = '"References' + ",Column" * 512 + '"\n'
        response = client.post(
            ANALYZE, json={"files": [upload(".csv", header + "Private row\n")]}
        )
        assert response.status_code == 422 and "Private row" not in response.text
        body = {"files": [upload(".csv", "Title,References\nStudy,\n")]}
        info = client.post(ANALYZE, json=body).json()
        assert info["summary"]["references"] == 0 and not info["pairs"]
        export = client.post(
            EXPORT, json=dict(body, approved=[], operation_id=info["operation_id"])
        ).json()
        assert export["exports"][0]["text"] == "Title,References\nStudy,\n"


def test_evidence_and_reversible_canonical_choices():
    import csv
    import json
    from io import BytesIO, StringIO
    from zipfile import ZipFile

    body = {
        "sample": "scopus",
        "options": {
            "auto_merge_threshold": 100,
            "review_threshold": 90,
            "verbose": True,
        },
    }
    with TestClient(app) as client:
        analysis = client.post(ANALYZE, json=body).json()
        assert analysis["archive"] is None
        summary = analysis["summary"]
        assert (
            summary["missing_doi"],
            summary["doi_groups"],
            summary["compared_pairs"],
        ) == (17, 1, 5)
        assert summary["clusters"] == summary["final_clusters"] == 16
        pair = analysis["pairs"][0]
        proof = pair["evidence"]
        assert proof["group"] == "ya"
        assert proof["a"]["year"] == proof["b"]["year"] == "1985"
        assert proof["a"]["first_author"] == proof["b"]["first_author"] == "porter"
        assert "superior" not in proof["a"]["normalized"]
        assert "superior" in proof["b"]["normalized"]
        assert (
            round(proof["token_score"] + proof["adjustment"])
            == pair["confidence"]
            == 97
        )
        op = dict(body, operation_id=analysis["operation_id"])
        original = client.post(EXPORT, json=dict(op, approved=[])).json()
        for side in ("a", "b"):
            preferred = {pair["id"]: side}
            data = client.post(
                EXPORT, json=dict(op, approved=[pair["id"]], preferred=preferred)
            ).json()
            assert data["summary"]["final_clusters"] == 15
            csv_text = next(
                item["text"]
                for item in data["exports"]
                if item["filename"] == "reference_mapping.csv"
            )
            for rows in (data["mapping"], csv.DictReader(StringIO(csv_text))):
                assert {
                    r["raw_reference"] for r in rows if r["reason"] == "manual_merge"
                } == {pair["raw_reference_a"], pair["raw_reference_b"]}
            mapping = {
                r["raw_reference"]: r["canonical_reference"] for r in data["mapping"]
            }
            assert (
                mapping[pair["raw_reference_a"]]
                == mapping[pair["raw_reference_b"]]
                == pair["raw_reference_" + side]
            )
            assert (
                json.loads(data["exports"][-1]["text"])["preferred_versions"]
                == preferred
            )
            with ZipFile(BytesIO(base64.b64decode(data["archive"]))) as package:
                assert package.namelist() == [
                    item["filename"] for item in data["exports"]
                ]
                for item in data["exports"]:
                    assert package.read(item["filename"]) == item["text"].encode()
            assert (
                client.post(
                    EXPORT, json=dict(op, approved=[], preferred=preferred)
                ).status_code
                == 422
            )
        assert client.post(EXPORT, json=dict(op, approved=[])).json() == original


def test_transitive_canonical_conflict_and_structured_floor():
    body = {
        "files": [
            upload(
                ".csv",
                "References\nSmith 2001 V12 P123 apple; Smith 2001 V12 P123 berry; Smith 2001 V12 P123 lemon\n",
            )
        ],
        "options": {"auto_merge_threshold": 100, "review_threshold": 0},
    }
    with TestClient(app) as client:
        data = client.post(ANALYZE, json=body).json()
        assert all(
            pair["evidence"]["structured_floor"] and pair["confidence"] == 98
            for pair in data["pairs"]
        )
        a, b, _ = [pair["id"] for pair in data["pairs"]]
        export = dict(body, operation_id=data["operation_id"], approved=[a, b])
        bad = client.post(EXPORT, json=dict(export, preferred={a: "a", b: "b"}))
        assert bad.status_code == 422 and "Pairs 1 and 2" in bad.text
        correct = client.post(EXPORT, json=dict(export, preferred={a: "a", b: "a"}))
        assert correct.json()["summary"]["final_clusters"] == 1


def test_labeled_document_identifiers_ties_and_citation_suffixes():
    # Labels specify distinct works independently of the similarity scorer.
    rows = [
        (
            1,
            [
                "Article,2020,Kim,https://doi.org/10.1234/A",
                "Title change,2021,Other,10.1234/a",
            ],
        ),
        (2, ["First,2020,Kim,N/A", "Unrelated,1990,Lee,N/A"]),
        (
            3,
            [
                "Methods,2020,Kim,10.1234/a",
                "Methods,2020,Kim,10.1234/b",
                "Methods,2020,Kim,",
            ],
        ),
    ]
    with TestClient(app) as client:
        for expected, docs in rows:
            for order in [docs, docs[::-1]]:
                data = "Title,Year,Authors,DOI,References\n" + "".join(
                    doc + ",Smith 2020\n" for doc in order
                )
                body = {"mode": "merge", "files": [upload(".csv", data)]}
                analysis = client.post(ANALYZE, json=body).json()
                assert analysis["summary"]["canonical_documents"] == expected
                assert analysis["summary"]["ambiguous_documents"] == int(expected == 3)
        # Parentheses in a DOI may be followed by an essential suffix.
        body = {
            "files": [
                upload(
                    ".csv",
                    "References\nKim 2020 DOI:10.1234/s(42)a; Kim 2020 DOI:10.1234/s(42)b; Kim (https://doi.org/10.1234/S(42)B).\n",
                )
            ]
        }
        analysis = client.post(ANALYZE, json=body).json()
        assert (
            analysis["summary"]["clusters"] == 2
            and analysis["summary"]["doi_groups"] == 1
        )


def test_csv_cell_protection_and_private_temporary_file_cleanup(tmp_path, monkeypatch):
    import csv
    from functools import partial
    from io import StringIO
    from tempfile import TemporaryDirectory
    from projects.bibclean import service

    monkeypatch.setattr(
        service, "TemporaryDirectory", partial(TemporaryDirectory, dir=tmp_path)
    )
    body = {
        "files": [upload(".csv", "+Extra,Title,References\n@name, =1+1,-Smith 2001\n")]
    }
    with TestClient(app) as client:
        analysis = client.post(ANALYZE, json=body).json()
        assert not list(tmp_path.iterdir())
        export = client.post(
            EXPORT, json=dict(body, operation_id=analysis["operation_id"], approved=[])
        ).json()
        assert export["summary"]["protected_cells"] == 6
        assert list(csv.reader(StringIO(export["exports"][0]["text"]))) == [
            ["'+Extra", "Title", "References"],
            ["'@name", "' =1+1", "'-Smith 2001"],
        ]
        assert not list(tmp_path.iterdir())
        for bad in [
            b"References\nPRIVATE\0\n",
            b"Title,References\nPRIVATE,\xff",
            b"PRIVATE\nwrong format",
            b"References\n"
            + b"; ".join(f"Smith 2001 work{i}".encode() for i in range(33))
            + b"\n",
        ]:
            result = client.post(
                ANALYZE,
                json={
                    "files": [
                        {"suffix": ".csv", "content": base64.b64encode(bad).decode()}
                    ],
                    "options": {"auto_merge_threshold": 100, "review_threshold": 0},
                },
            )
            assert result.status_code == 422 and "PRIVATE" not in result.text
            assert not list(tmp_path.iterdir())


def test_downloaded_data_round_trip_with_exported_settings():
    import json

    with TestClient(app) as client:
        for sample in ("scopus", "wos", "both"):
            payload = {
                "sample": sample,
                "mode": "merge" if sample == "both" else "clean",
                "options": {"deduplicate": True},
            }

            def export_data(body):
                analysis = client.post(ANALYZE, json=body).json()
                return client.post(
                    EXPORT,
                    json=dict(body, operation_id=analysis["operation_id"], approved=[]),
                ).json()["exports"]

            files = export_data(payload)
            again = export_data(
                {
                    "files": [
                        upload(Path(files[0]["filename"]).suffix, files[0]["text"])
                    ],
                    "options": json.loads(files[-1]["text"])["settings"],
                }
            )
            assert files[0]["text"] == again[0]["text"]


def test_distinct_document_mapping_ids_preserve_ambiguous_records():
    import csv
    from io import StringIO

    source = (
        "Title,Year,Authors,DOI,References\n"
        "Methods,2020,Kim,10.1234/a,Kim 2001\n"
        "Methods,2020,Kim,10.1234/b,Kim 2002\n"
        "Methods,2020,Kim,,Kim 2003\n"
        "Methods,2020,Kim,,Kim 2004\n"
        "Methods,2020,Lee,,Lee 2005\n"
        "Methods,2020,Kim,10.1234/a,Kim 2006\n"
    )
    body = {"mode": "merge", "files": [upload(".csv", source)]}
    with TestClient(app) as client:
        result = client.post(ANALYZE, json=body).json()
        assert result["summary"]["canonical_documents"] == 5
        assert result["summary"]["ambiguous_documents"] == 2
        request = dict(body, operation_id=result["operation_id"], approved=[])
        exports = client.post(EXPORT, json=request).json()["exports"]
        assert client.post(EXPORT, json=request).json()["exports"] == exports
        text = next(
            f["text"] for f in exports if f["filename"] == "document_mapping.csv"
        )
        rows = list(csv.DictReader(StringIO(text)))
        assert len({r["raw_doc_id"] for r in rows}) == len(rows) == 6
        ids = [r["canonical_doc_id"] for r in rows]
        assert len(set(ids)) == 5
        assert ids[0] == ids[5] == "doi:10.1234/a"
        assert ids[2].endswith("#row3") and ids[3].endswith("#row4")
        assert [r["match_reason"] for r in rows[2:4]] == ["ambiguous_title"] * 2
