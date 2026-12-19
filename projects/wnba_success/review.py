"""Read-only NCAA profile review. No professional outcome model is approved."""

import json

import numpy as np

from . import service


def _catalog():
    catalog = {}
    for suffix in ("v1", "supplement_v1"):
        path = service.ROOT / f"fixtures/college_careers_{suffix}.json"
        data = json.loads(path.read_text())
        for college, team in data["colleges"].items():
            players = catalog.setdefault(college, {"players": {}})["players"]
            for player, entry in team["players"].items():
                if player in players:
                    raise ValueError("Ambiguous sample career")
                players[player] = {**entry, "version": data["version"]}
    return catalog


COLLEGES = _catalog()


def _sensitivity(model, names):
    """Change in legacy linear predictor, relative to no added entries or rebounds."""
    scales = model["preprocess"].named_transformers_["num"]["scaler"].scale_

    def slope(key):
        return float(
            model["model"].coef_[0][names.index("num__" + key)]
            / scales[service.SCHEMA["features"].index(key)]
        )

    award = slope("award_count")
    drb = slope("tot_drb")
    return [
        dict(rebounds=n, changes=[n * drb + k * award for k in range(9)])
        for n in (0, 50, 100, 150, 200)
    ]


def inspect_career(frame, college):
    """Explain the historical transformation without calling predict or predict_proba."""
    if len(frame) != 1 or not frame.columns.is_unique:
        raise ValueError("Expected one unambiguous career")
    model = service.classifier()
    inputs = service.build_model_input(frame, college)
    inputs = inputs.replace([np.inf, -np.inf], np.nan)
    for key in ("pg_2p%", "tot_2p%", "pg_fg%", "pg_3p%", "pg_ft%"):
        if not inputs[key].dropna().between(0, 1).all():
            raise ValueError("Shooting percentages must be fractions")
    # A made three on a single attempt can yield 1.5 true shooting.
    if not inputs["adv_ts%"].dropna().between(0, 1.5).all():
        raise ValueError("True shooting must use fractional units")
    details = service.explain_inputs(model, inputs)
    observed = sum(f["raw"] is not None for f in details["features"])
    return dict(
        **details,
        status="retired_ncaa_target",
        model_version="legacy-ce291fb",
        observed=observed,
        required=len(details["features"]),
        probability=None,
        label=None,
        scenarios=_sensitivity(model, service.SCHEMA["selected_features"]),
    )
