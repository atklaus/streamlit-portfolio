"""Inference for the shipped pipeline. Keep the training schema and missing values intact."""

from functools import lru_cache
import json
import re
from pathlib import Path
from threading import Lock

import joblib
import numpy as np
import pandas as pd

from .probability import positive_probability

ROOT = Path(__file__).parent
SCHEMA = json.loads((ROOT / "model/feature_schema.json").read_text())
SAMPLE = json.loads((ROOT / "fixtures/offline_catalog.json").read_text())
COLLEGE_TEAM_ALIASES = {
    "middletennesseestate": "Middle Tennessee",
    "connecticut": "UConn",
}
CONFERENCE_ALIASES = {
    "americanathleticconference": "AAC",
    "atlanticcoastconference": "ACC",
    "bigtwelve": "Big 12",
    "big12conference": "Big 12",
    "bigeastconference": "Big East",
    "big10": "Big Ten",
    "bigtenconference": "Big Ten",
    "pac10conference": "Pac-10",
    "pac12conference": "Pac-12",
    "southeasternconference": "SEC",
}


def _patch_model_compat(model):
    try:
        from sklearn.compose import ColumnTransformer
    except Exception:
        return
    targets = []
    if isinstance(model, ColumnTransformer):
        targets.append(model)
    if hasattr(model, "named_steps"):
        for step in model.named_steps.values():
            if isinstance(step, ColumnTransformer):
                targets.append(step)
    for transformer in targets:
        if not hasattr(transformer, "_name_to_fitted_passthrough"):
            transformer._name_to_fitted_passthrough = {}


_load_lock = Lock()


def classifier():
    # lru_cache permits concurrent misses. Serialize only cache access, so
    # cold requests share one deserialization and inference remains parallel.
    with _load_lock:
        return _cached_classifier()


@lru_cache(maxsize=1)
def _cached_classifier():
    model = joblib.load(ROOT / "model/wnba_success_model.joblib")
    _patch_model_compat(model)
    if list(model.feature_names_in_) != SCHEMA["features"]:
        raise ValueError("Model schema mismatch")
    return model


def _normalize_text(value: str) -> str:
    if not value:
        return ""
    cleaned = re.sub(r"[^a-z0-9]+", "", str(value).lower())
    return cleaned


def _set_one_hot(model_input, col_name):
    if col_name and col_name in model_input.columns:
        model_input[col_name] = 1


def _find_one_hot_column(columns, prefix, value):
    normalized_value = _normalize_text(value)
    if not normalized_value:
        return None
    for col in columns:
        if not str(col).startswith(prefix):
            continue
        suffix = str(col)[len(prefix) :]
        if _normalize_text(suffix) == normalized_value:
            return col
    return None


def build_model_input(base_df, college):
    features = base_df.copy()
    if "adv_per_college" not in features.columns and "adv_per" in features.columns:
        features["adv_per_college"] = features["adv_per"]
    if "adv_efg%" not in features.columns:
        if all(col in features.columns for col in ("pg_fg", "pg_3p", "pg_fga")):
            denom = pd.to_numeric(features["pg_fga"], errors="coerce")
            numer = pd.to_numeric(
                features["pg_fg"], errors="coerce"
            ) + 0.5 * pd.to_numeric(features["pg_3p"], errors="coerce")
            features["adv_efg%"] = numer / denom.replace(0, np.nan)
        elif all(col in features.columns for col in ("tot_fg", "tot_3p", "tot_fga")):
            denom = pd.to_numeric(features["tot_fga"], errors="coerce")
            numer = pd.to_numeric(
                features["tot_fg"], errors="coerce"
            ) + 0.5 * pd.to_numeric(features["tot_3p"], errors="coerce")
            features["adv_efg%"] = numer / denom.replace(0, np.nan)

    model_input = features.reindex(columns=SCHEMA["features"]).copy()
    college_value = college
    if college_value:
        normalized_college = _normalize_text(college_value)
        college_col = _find_one_hot_column(
            model_input.columns, "college_team_", college_value
        )
        if college_col is None:
            college_alias = COLLEGE_TEAM_ALIASES.get(normalized_college)
            if college_alias:
                college_col = _find_one_hot_column(
                    model_input.columns, "college_team_", college_alias
                )
        _set_one_hot(model_input, college_col)

    conf_value = None
    for col in ("pg_conf", "adv_conf", "tot_conf"):
        if col in features.columns and features[col].notna().any():
            conf_value = str(features[col].iloc[0])
            break
    if conf_value:
        normalized_conf = _normalize_text(conf_value)
        conf_col = _find_one_hot_column(model_input.columns, "conference_", conf_value)
        if conf_col is None:
            conf_alias = CONFERENCE_ALIASES.get(normalized_conf)
            if conf_alias:
                conf_col = _find_one_hot_column(
                    model_input.columns, "conference_", conf_alias
                )
        _set_one_hot(model_input, conf_col)

    for col in model_input.columns:
        if col.startswith("college_team_") or col.startswith("conference_"):
            model_input[col] = model_input[col].fillna(0)

    return model_input.apply(pd.to_numeric, errors="coerce")


# Keep additional context distinct from the 20 fields selected by the model.
# In the source, pg_* shooting rates are fractions and advanced rates are
# already expressed in percentage points.
CONTEXT_STATS = (
    "pg_pts",
    "pg_2p%",
    "pg_fg%",
    "pg_3p%",
    "pg_ft%",
    "pg_mp",
    "pg_g",
    "pg_trb",
    "pg_ast",
    "pg_stl",
    "pg_blk",
    "pg_tov",
    "adv_trb%",
    "adv_ast%",
    "adv_stl%",
)


def career_stats(values):
    return {
        key: float(values[key])
        for key in CONTEXT_STATS
        if key in values and np.isfinite(values[key])
    }


def _award_curves(model, inputs, medians):
    """Vary only two missing, independent inputs in the sparse examples.

    There are no rebound totals or individual honors to reconcile in those
    records. Never substitute these assumptions into a live stat line.
    """
    if not inputs[["award_count", "tot_drb", "AP_count", "tot_trb"]].isna().all().all():
        return []
    rebounds = sorted({200, 400, int(medians["tot_drb"]), 600, 800})
    awards = range(9)
    batch = pd.concat([inputs] * (len(rebounds) * len(awards)), ignore_index=True)
    batch["tot_drb"] = np.repeat(rebounds, len(awards))
    batch["award_count"] = np.tile(awards, len(rebounds))
    try:
        scores = model.predict_proba(batch)[:, list(model.classes_).index(1)]
        if not np.all(np.isfinite(scores) & (scores >= 0) & (scores <= 1)):
            return []
        rows = scores.reshape(len(rebounds), len(awards))
    except (AttributeError, IndexError, TypeError, ValueError):
        return []
    return [
        dict(rebounds=count, probabilities=row.tolist())
        for count, row in zip(rebounds, rows, strict=True)
    ]


def explain_inputs(model, inputs):
    pipeline = model[:-1]
    names = list(pipeline.get_feature_names_out())
    if names != SCHEMA["selected_features"]:
        raise ValueError("Selected feature mismatch")
    imputer = model["preprocess"].named_transformers_["num"]["imputer"]
    if (
        imputer.strategy != "median"
        or list(imputer.feature_names_in_) != SCHEMA["features"]
    ):
        raise ValueError("Imputer schema mismatch")
    medians = dict(zip(imputer.feature_names_in_, imputer.statistics_, strict=True))
    values = pipeline.transform(inputs)[0]
    effects = values * model.named_steps["model"].coef_[0]
    selected = []
    for name, effect in zip(names, effects, strict=True):
        key = name.split("__", 1)[-1]
        raw = inputs[key].iloc[0]
        selected.append(
            dict(
                name=key,
                raw=None if pd.isna(raw) else float(raw),
                contribution=float(effect),
                used=float(medians[key] if pd.isna(raw) else raw),
            )
        )
    return dict(
        intercept=float(model["model"].intercept_[0]),
        stats=career_stats(inputs.iloc[0]),
        features=selected,
    )


def estimate(frame, college, *, sample_scenarios=False):
    """Legacy replay only. The positive label represents NCAA career Win Shares."""
    model = classifier()
    inputs = build_model_input(frame, college)
    details = explain_inputs(model, inputs)
    imputer = model["preprocess"].named_transformers_["num"]["imputer"]
    medians = dict(zip(imputer.feature_names_in_, imputer.statistics_, strict=True))
    label = int(model.predict(inputs)[0])
    probability = positive_probability(model, inputs)
    return dict(
        label=label,
        probability=probability,
        **details,
        scenarios=_award_curves(model, inputs, medians)
        if sample_scenarios and probability is not None
        else [],
    )
