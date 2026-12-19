from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
import numpy as np
from PIL import Image
import pytest

from api.limits import IMAGE_SLOTS
from api.main import app
from projects.landscape_img import service
from projects.landscape_img.inference import (
    CLASS_NAMES,
    prepare_model_batch,
    decode_uploaded_image,
)

client = TestClient(app)
url = "/api/v1/landscape/classify"
headers = {"Content-Type": "application/octet-stream"}


def picture(size, fmt):
    stream = BytesIO()
    Image.new("RGB", size, (85, 150, 201)).save(stream, format=fmt)
    return stream.getvalue()


@pytest.mark.parametrize(
    "size, fmt",
    [((1, 1), "PNG"), ((10000, 1), "BMP"), ((1, 10000), "WEBP"), ((251, 327), "JPEG")],
)
def test_real_model_and_edge_shapes(size, fmt):
    response = client.post(url, content=picture(size, fmt), headers=headers)
    assert response.status_code == 200
    out = response.json()
    assert (out["width"], out["height"]) == size
    assert max(out["resized_width"], out["resized_height"]) <= 1200
    assert 1 <= out["tiles"] <= 100
    assert sum(row["votes"] for row in out["scores"]) == out["tiles"]
    assert sum(row["probability"] for row in out["scores"]) == pytest.approx(
        1, abs=1e-5
    )
    assert out["scores"][0]["label"] == out["label"]


def test_saved_model_matches_streamlit_full_coverage():
    data = (
        Path(__file__).resolve().parents[2] / "static/images/frisbee.jpeg"
    ).read_bytes()
    batch, meta = prepare_model_batch(decode_uploaded_image(data))
    model, _ = service.runtime()
    expected = model.predict(batch, batch_size=min(64, len(batch)), verbose=0)
    result = client.post(url, content=data, headers=headers).json()
    assert meta.tile_count == result["tiles"]
    assert result["label"] == CLASS_NAMES[expected.mean(axis=0).argmax()]
    scores = {r["label"]: r["probability"] for r in result["scores"]}
    np.testing.assert_allclose(
        [scores[k] for k in CLASS_NAMES], expected.mean(axis=0), atol=1e-6
    )


def test_invalid_busy_and_over_limit_before_inference(monkeypatch):
    assert client.post(url, json={"secret": "image"}).status_code == 415
    assert client.post(url, content=b"secret", headers=headers).status_code == 422
    monkeypatch.setattr(service, "MAX_PIXELS", 3)
    assert (
        client.post(url, content=picture((2, 2), "PNG"), headers=headers).status_code
        == 422
    )
    with IMAGE_SLOTS:
        assert client.post(url, content=b"x", headers=headers).status_code == 503
    assert (
        client.post(
            url, content=iter([b"x" * 1024**2] * 26), headers=headers
        ).status_code
        == 413
    )
