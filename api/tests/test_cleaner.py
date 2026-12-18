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
        export = client.post(EXPORT, json={**body, "operation_id": result["operation_id"], "approved": []}).json()
        encoded = base64.b64encode((FIXTURES / "scopus_sample.csv").read_bytes()).decode()
        upload = {"files": [{"suffix": ".csv", "content": encoded}]}
        analysis = client.post(ANALYZE, json=upload).json()
        assert analysis == result
        df, col = load_scopus_csv(str(FIXTURES / "scopus_sample.csv"))
        _, _, mapping = canonicalize_references(extract_scopus_references(df, col))
        expected = apply_mapping_to_scopus(df, col, mapping).to_csv(index=False)
        assert export["exports"][0]["text"].encode() == expected.encode()


def test_wos_and_merge_export():
    with TestClient(app) as client:
        for sample, mode, filename in [("wos", "clean", "references_cleaned.txt"), ("both", "merge", "merged_cleaned.csv")]:
            body = {"sample": sample, "mode": mode}
            result = client.post(ANALYZE, json=body)
            assert result.status_code == 200
            output = client.post(EXPORT, json={**body, "operation_id": result.json()["operation_id"], "approved": []})
            assert output.status_code == 200
            assert output.json()["exports"][0]["filename"] == filename
            assert output.json()["exports"][0]["text"]


def test_reviews_require_current_operation_and_valid_pairs():
    with TestClient(app) as client:
        body = {"sample": "scopus", "options": {"auto_merge_threshold": 100, "review_threshold": 0}}
        result = client.post(ANALYZE, json=body).json()
        assert result["pairs"]
        op = result["operation_id"]
        assert client.post(EXPORT, json={**body, "operation_id": "0"*64, "approved": []}).status_code == 422
        assert client.post(EXPORT, json={**body, "operation_id": op, "approved": ["unknown"]}).status_code == 422
        result = client.post(EXPORT, json={**body, "operation_id": op, "approved": [result["pairs"][0]["id"]]})
        assert result.status_code == 200
        assert '"approved_review_pairs": 1' in result.json()["exports"][-1]["text"]


def test_zero_threshold_and_concurrent_options():
    def analyze(threshold):
        with TestClient(app) as client:
            res = client.post(ANALYZE, json={"sample": "scopus", "options":{"auto_merge_threshold": threshold, "review_threshold": 0}})
            assert res.status_code == 200
            return res.json()
    with ThreadPoolExecutor(2) as pool:
        low, high = list(pool.map(analyze, [0, 100]))
    assert low["operation_id"] != high["operation_id"]
    assert low["summary"]["clusters"] < high["summary"]["clusters"]
    assert analyze(0) == low


def test_upload_and_validation_limits():
    with TestClient(app) as client:
        assert client.post(ANALYZE, content="x" * (3*1024*1024+1)).status_code == 413
        response = client.post(ANALYZE, json={"files": [{"suffix":".pdf","content":"PRIVATE_UPLOAD"}]})
        assert response.status_code == 422
        assert "PRIVATE_UPLOAD" not in response.text
