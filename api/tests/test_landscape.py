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
    assert_coverage(out)
    assert out["inference_ms"] > 0
    assert len(response.content) < 40_000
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
    assert_coverage(result)
    np.testing.assert_allclose(
        [[r["scores"][name] for name in CLASS_NAMES] for r in result["regions"]],
        expected, atol=1e-6,
    )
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


def assert_coverage(result):
    width, height = result["resized_width"], result["resized_height"]
    assert result["tile_width"] == result["tile_height"] == 150
    assert len(result["regions"]) == result["tiles"]
    covered = np.zeros((height, width), dtype=bool)
    for region in result["regions"]:
        x, y = region["x"], region["y"]
        w, h = region["width"], region["height"]
        assert (w, h) == (min(150, width - x), min(150, height - y))
        covered[y:y+h, x:x+w] = True
        assert set(region["scores"]) == set(CLASS_NAMES)
        assert region["label"] == max(region["scores"], key=region["scores"].get)
    assert covered.all()
    for score in result["scores"]:
        assert score["votes"] == sum(
            r["label"] == score["label"] for r in result["regions"]
        )


def test_exif_rotation_and_clipped_origins_match_decoded_pixels(monkeypatch):
    buf = BytesIO()
    exif = Image.Exif()
    exif[274] = 6
    pixels = np.random.default_rng(7).integers(256, size=(271, 307, 3), dtype=np.uint8)
    Image.fromarray(pixels).save(buf, format="JPEG", exif=exif)
    data = buf.getvalue()
    frame = service.decode(data)
    assert frame.shape == (307, 271, 3)
    inputs = []

    def observe(batch):
        inputs.extend(batch)
        return np.full((len(batch), 6), 1 / 6)

    monkeypatch.setattr(service, "predict_tiles", observe)
    result = client.post(url, content=data, headers=headers).json()
    assert_coverage(result)
    assert [(r["x"], r["y"]) for r in result["regions"]] == [
        (x, y) for y in [0, 120, 157] for x in [0, 120, 121]
    ]
    for region, tile in zip(result["regions"], inputs, strict=True):
        x, y = region["x"], region["y"]
        np.testing.assert_array_equal(tile, frame[y:y+150, x:x+150])


@pytest.mark.parametrize("fmt,stored", [("WEBP", True), ("PNG", False), ("JPEG", False)])
def test_overlay_orientation_agrees_with_decoder(fmt, stored, monkeypatch):
    exif = Image.Exif()
    exif[274] = 6
    data = BytesIO()
    Image.new("RGB", (150, 165)).save(data, format=fmt, exif=exif)
    monkeypatch.setattr(
        service, "predict_tiles", lambda batch: np.full((len(batch), 6), 1 / 6)
    )
    result = client.post(url, content=data.getvalue(), headers=headers).json()
    assert result["stored_orientation"] is stored
    assert (result["width"], result["height"]) == ((150, 165) if stored else (165, 150))
    assert_coverage(result)
