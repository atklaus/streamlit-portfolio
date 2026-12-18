"""Report only probabilities actually produced by the trained classifier."""
from __future__ import annotations

import math


def positive_probability(model, features) -> float | None:
    try:
        classes = list(model.classes_)
        column = classes.index(1)
        value = float(model.predict_proba(features)[0, column])
    except Exception:
        return None
    return value if math.isfinite(value) and 0 <= value <= 1 else None
