import numpy as np

from projects.landscape_img.inference import prepare_model_batch, tile_image_full_coverage


def test_full_coverage_includes_bottom_and_right_edges():
    image = np.zeros((271, 313, 3), dtype=np.uint8)
    image[-1, -1] = [255, 128, 64]
    tiles = tile_image_full_coverage(image)
    assert list(tiles[-1, -1, -1]) == [255, 128, 64]


def test_tiny_image_and_extreme_panorama_remain_bounded():
    for shape in [(1, 1, 3), (1, 10000, 3), (10000, 1, 3)]:
        batch, meta = prepare_model_batch(np.zeros(shape, dtype=np.uint8))
        assert max(meta.resized_height, meta.resized_width) <= 1200
        assert batch.shape[1:] == (150, 150, 3)
        assert 1 <= meta.tile_count <= 100
        assert batch.dtype == np.float32
