"""Run as python -m scripts.benchmark_landscape. Five warm medians in ms."""

from projects.landscape_img.inference import prepare_model_batch
from time import perf_counter
import numpy as np
import tensorflow as tf

tf.config.threading.set_intra_op_parallelism_threads(2)
tf.config.threading.set_inter_op_parallelism_threads(1)
m = tf.keras.models.load_model("projects/landscape_img/model", compile=False)
m.trainable = False
print(m.input_shape, m.output_shape)


@tf.function(input_signature=[tf.TensorSpec([None, 150, 150, 3], tf.float32)])
def infer(x):
    return m(x, training=False)


for shape in [(150, 150), (600, 900), (1200, 1200)]:
    rgb = np.random.default_rng(42).integers(0, 256, (*shape, 3), dtype=np.uint8)
    batch, _ = prepare_model_batch(rgb)

    def timed(f):
        out = f()
        times = []
        for i in range(5):
            s = perf_counter()
            f()
            times.append(1000 * (perf_counter() - s))
        return round(float(np.median(times)), 2), out

    print(shape, len(batch), timed(lambda: prepare_model_batch(rgb))[0])
    t, old = timed(lambda: m.predict(batch, verbose=0, batch_size=min(len(batch), 64)))
    print("predict", t)
    for size in [8, 16]:
        t, new = timed(
            lambda: np.concatenate(
                [infer(batch[i : i + size]).numpy() for i in range(0, len(batch), size)]
            )
        )
        np.testing.assert_allclose(old, new, atol=1e-6)
        print(size, t, abs(old - new).max())
