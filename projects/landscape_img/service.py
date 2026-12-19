"""Bounded CPU inference on the unchanged Keras SavedModel."""

from functools import lru_cache
from io import BytesIO
from pathlib import Path
from time import perf_counter

import numpy as np
from PIL import Image

from .inference import (
    CLASS_NAMES,
    MODEL_INPUT_SIZE,
    aggregate_predictions,
    decode_uploaded_image,
    prepare_model_batch,
    tile_origins,
)

MAX_BYTES = 25 * 1024 * 1024
MAX_PIXELS = 16_000_000


class InvalidImage(ValueError):
    pass


def decode(data: bytes):
    if not 0 < len(data) <= MAX_BYTES:
        raise InvalidImage("Choose an image up to 25 MiB.")
    try:
        # Inspect headers before allocating the full OpenCV image.
        with Image.open(
            BytesIO(data), formats=["JPEG", "PNG", "WEBP", "BMP"]
        ) as header:
            if header.width * header.height > MAX_PIXELS or max(header.size) > 65535:
                raise InvalidImage(
                    "Use an image up to 16 megapixels and 65,535 pixels per side."
                )
            if getattr(header, "is_animated", False):
                raise InvalidImage("Select a single still image.")
            header.verify()
        return decode_uploaded_image(data)
    except InvalidImage:
        raise
    except Exception:
        raise InvalidImage(
            "Unable to read this image. Choose a JPEG, PNG, WebP or BMP file."
        ) from None


@lru_cache(maxsize=1)
def runtime():
    import tensorflow as tf

    model = tf.keras.models.load_model(
        str(Path(__file__).parent / "model"), compile=False
    )
    model.trainable = False

    @tf.function(
        input_signature=[tf.TensorSpec([None, *MODEL_INPUT_SIZE, 3], tf.float32)]
    )
    def infer(batch):
        with tf.device("/CPU:0"):
            return model(batch, training=False)

    return model, infer


def predict_tiles(batch):
    _, infer = runtime()
    # The largest grids favor smaller activation buffers (see benchmark_landscape).
    size = 8 if len(batch) > 64 else 16
    probs = np.concatenate(
        [
            infer(batch[i : i + size].astype(np.float32, copy=False)).numpy()
            for i in range(0, len(batch), size)
        ]
    )
    if (
        probs.shape != (len(batch), len(CLASS_NAMES))
        or not np.isfinite(probs).all()
        or (probs < 0).any()
        or (probs > 1).any()
        or not np.allclose(probs.sum(axis=1), 1, atol=1e-5)
    ):
        raise ValueError("Invalid model output")
    return probs


def classify(data: bytes):
    batch, meta = prepare_model_batch(decode(data), as_uint8=True)
    start = perf_counter()
    probs = predict_tiles(batch)
    inference_ms = 1000 * (perf_counter() - start)
    winner, _, means, _ = aggregate_predictions(probs)
    votes = np.bincount(probs.argmax(axis=1), minlength=len(CLASS_NAMES))
    origins = tile_origins(
        meta.resized_height, meta.resized_width, meta.tile_size, meta.overlap
    )
    tile_h, tile_w = meta.tile_size
    return dict(
        inference_ms=round(inference_ms, 2),
        # The pinned decoder applies EXIF orientation on JPEG and PNG but
        # uses the stored raster on WebP. Do not rely on the upload MIME type.
        stored_orientation=data[:4] == b"RIFF" and data[8:12] == b"WEBP",
        tile_width=tile_w,
        tile_height=tile_h,
        regions=[
            dict(
                x=x,
                y=y,
                width=min(tile_w, meta.resized_width - x),
                height=min(tile_h, meta.resized_height - y),
                label=CLASS_NAMES[row.argmax()],
                scores=dict(zip(CLASS_NAMES, row.tolist(), strict=True)),
            )
            for (x, y), row in zip(origins, probs, strict=True)
        ],
        width=meta.original_width,
        height=meta.original_height,
        resized_width=meta.resized_width,
        resized_height=meta.resized_height,
        tiles=meta.tile_count,
        label=CLASS_NAMES[winner],
        scores=[
            dict(label=CLASS_NAMES[i], probability=float(means[i]), votes=int(votes[i]))
            for i in np.argsort(-means, kind="stable")
        ],
    )
