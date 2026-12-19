"""Audit the quarantined ce291fb pipeline. Never expose these scores as forecasts."""

from hashlib import sha256
import json
from math import exp, isclose
from pathlib import Path

import pandas as pd

from projects.wnba_success import service

ROOT = Path(service.ROOT)
PINNED = {
    "model/wnba_success_model.joblib": "f51213f1c0845ebd1061ec2913baef587f117fe274ea2a3378fdf639623aa604",
    "model/feature_schema.json": "39fa04342fff412eb12fce289a6f7df8b425672013776fed4b9894e23e719618",
    "fixtures/offline_catalog.json": "09b71e6d1268f6cd669f058bf64255fdc8950b7114bd6718a221abf661dcf939",
}


def parameters(model):
    numeric = model["preprocess"].named_transformers_["num"]
    imputer, scaler = numeric["imputer"], numeric["scaler"]
    columns = list(imputer.feature_names_in_)
    names = list(model[:-1].get_feature_names_out())
    if (
        names != service.SCHEMA["selected_features"]
        or columns != service.SCHEMA["features"]
        or imputer.strategy != "median"
        or list(model.classes_) != [0, 1]
    ):
        raise ValueError("Historical preprocessing or selected feature order changed")
    result = {}
    for name, beta in zip(names, model["model"].coef_[0], strict=True):
        key = name.removeprefix("num__")
        i = columns.index(key)
        result[key] = dict(
            median=imputer.statistics_[i],
            mean=scaler.mean_[i],
            scale=scaler.scale_[i],
            beta=beta,
        )
    return result


def audit(catalog, model, params, *, replay):
    for college, team in catalog["colleges"].items():
        for player, record in team["players"].items():
            frame = pd.DataFrame([record["features"]])
            inputs = service.build_model_input(frame, college)
            raw = inputs.iloc[0]
            missing = [k for k in params if pd.isna(raw[k])]
            row = dict(
                college=college,
                player=player,
                supplied=len(record["features"]),
                observed=[k for k in params if k not in missing],
                imputed=missing if replay else [],
                missing=missing,
            )
            if replay:
                # Rebuild from the fitted constants, independently of transform().
                effects = {}
                for key, p in params.items():
                    value = p["median"] if key in missing else raw[key]
                    effects[key] = (value - p["mean"]) / p["scale"] * p["beta"]
                logit = model["model"].intercept_[0] + sum(effects.values())
                score = 1 / (1 + exp(-logit))
                if not isclose(
                    score, model.predict_proba(inputs)[0, 1], rel_tol=0, abs_tol=1e-12
                ):
                    raise ValueError(f"Historical replay mismatch for {player}")
                row.update(
                    logit=logit,
                    legacy_ncaa_score=score,
                    imputed_logit=sum(effects[k] for k in missing),
                )
            yield row


def main():
    for file, expected in PINNED.items():
        if sha256((ROOT / file).read_bytes()).hexdigest() != expected:
            raise SystemExit(f"Historical input changed since ce291fb: {file}")
    model = service.classifier()
    params = parameters(model)
    catalogs = {}
    for path in sorted((ROOT / "fixtures").glob("*.json")):
        if path.name == "offline_catalog.json" or path.name.startswith(
            "college_careers"
        ):
            catalogs[path.name] = list(
                audit(
                    json.loads(path.read_text()),
                    model,
                    params,
                    replay=path.name
                    in {"offline_catalog.json", "college_careers_v1.json"},
                )
            )
    print(
        json.dumps(
            dict(
                purpose="Historical NCAA score reconstruction only. No WNBA predictions.",
                intercept=model["model"].intercept_[0],
                parameters=params,
                catalogs=catalogs,
            ),
            indent=2,
            allow_nan=False,
        )
    )


if __name__ == "__main__":
    main()
