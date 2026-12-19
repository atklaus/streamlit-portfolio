"""Reconstruct historical labels and refit a fixed specification for forensic comparison only."""

import argparse
import hashlib
import json
import subprocess
from io import BytesIO
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer

from recover_wnba_careers import PROJECT, REVISION, SCHEMA, SELECTED, read_history


def compare_sources(repo, eda):
    """Match two different snapshots by exact names and independently by all college stats."""
    data = subprocess.check_output(
        ["git", "-C", str(repo), "show", f"{REVISION}:use_data/all_ncaa_updated.xlsx"]
    )
    ncaa = pd.read_excel(BytesIO(data)).rename(columns={"adv_per": "adv_per_college"})
    if not ncaa.pg_season.eq("Career").all() or not eda.adv_season.eq("Career").all():
        raise ValueError("Expected college career rows")
    fields = [col for col in eda if col.startswith(("pg_", "adv_", "tot_"))]
    matched = eda.merge(ncaa, on="player_name", validate="1:1", suffixes=("", "_ncaa"))
    same_ws = np.isclose(matched.adv_ws, matched.adv_ws_ncaa, equal_nan=True)
    # Exact equality is evidence of copied lines, never an automated identity resolution.
    equal_lines = eda.merge(ncaa, on=fields, validate="1:m", suffixes=("", "_ncaa"))
    conflicts = equal_lines.query("player_name != player_name_ncaa")
    if len(fields) != 74 or len(equal_lines) != 516 or len(conflicts) != 3:
        raise ValueError("Unexpected source overlap")
    return {
        "ncaa_rows": len(ncaa),
        "eda_rows": len(eda),
        "ncaa_missing_totals": int(ncaa.tot_pts.isna().sum()),
        "shared_names": len(matched),
        "shared_names_with_overall_school": int(matched.pg_school.eq("Overall").sum()),
        "shared_names_with_different_ws": int((~same_ws).sum()),
        "matching_college_lines": len(equal_lines),
        "conflicting_names": conflicts[
            ["player_name", "player_name_ncaa"]
        ].values.tolist(),
        "debut_years": [int(eda.debut_year.min()), int(eda.debut_year.max())],
        "research_positive_ws48": int((eda.ws_48_pro > 0).sum()),
    }


def refit(frame):
    """Do not use this reconstruction to choose a new target or serve predictions."""
    raw = (PROJECT / "model/wnba_success_model.joblib").read_bytes()
    if (
        hashlib.sha256(raw).hexdigest()
        != "f51213f1c0845ebd1061ec2913baef587f117fe274ea2a3378fdf639623aa604"
    ):
        raise ValueError("Expected the 5d20b9a baseline")
    baseline = joblib.load(BytesIO(raw))
    target = SCHEMA["target_metadata"]
    ws = frame.adv_ws
    cutoff = ws.quantile(0.75)
    stats = {
        "count": int(ws.count()),
        "missing_rate": ws.isna().mean(),
        "mean": ws.mean(),
        "std": ws.std(),
        "median": ws.median(),
        "p25": ws.quantile(0.25),
        "p50": ws.median(),
        "p75": cutoff,
    }
    for key, value in stats.items():
        np.testing.assert_allclose(
            value, target["career_win_shares_stats"][key], atol=1e-12, rtol=0
        )
    np.testing.assert_allclose(cutoff, target["threshold"], atol=1e-12, rtol=0)
    cols = frame.columns.drop(
        ["adv_dws", "adv_ows", "adv_ws", "adv_ws/40", "ws_48_pro"]
    )
    if (
        list(cols) != SCHEMA["features"]
        or target["career_win_shares_source_column"] != "adv_ws"
    ):
        raise ValueError("Historical input or label schema changed")
    X = frame.loc[ws.notna(), cols]
    y = (ws.dropna() >= cutoff).astype(int)
    train, test, labels, held_out = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    imputer = SimpleImputer(strategy="median").fit(train)
    scaler = StandardScaler().fit(imputer.transform(train))
    stored = baseline["preprocess"].named_transformers_["num"]
    for observed, saved in [
        (imputer.statistics_, stored["imputer"].statistics_),
        (scaler.mean_, stored["scaler"].mean_),
        (scaler.scale_, stored["scaler"].scale_),
    ]:
        np.testing.assert_allclose(observed, saved, atol=1e-11, rtol=1e-12)
    idx = cols.get_indexer(SELECTED)
    np.testing.assert_array_equal(
        idx, baseline["feature_select"].get_support(indices=True)
    )

    def prepare(rows):
        return scaler.transform(imputer.transform(rows))[:, idx]

    refitted = LogisticRegression(C=100, max_iter=5000, random_state=42).fit(
        prepare(train), labels
    )
    diff = refitted.coef_ - baseline["model"].coef_
    logits = refitted.decision_function(prepare(test)) - baseline.decision_function(
        test
    )
    np.testing.assert_allclose(diff, 0, atol=1e-6)
    np.testing.assert_allclose(
        refitted.intercept_, baseline["model"].intercept_, atol=1e-6
    )
    np.testing.assert_allclose(logits, 0, atol=1e-5)

    def replay(inputs):
        probabilities = baseline.predict_proba(inputs)[:, 1]
        return {
            "roc_auc": roc_auc_score(held_out, probabilities),
            "brier": brier_score_loss(held_out, probabilities),
            "confusion_matrix": confusion_matrix(
                held_out, probabilities >= 0.5
            ).tolist(),
        }

    return {
        "ncaa_only_ablation": {
            "recorded": replay(test),
            "two_inputs": replay(test[["pg_2p%", "pg_pts"]].reindex(columns=cols)),
            "prevalence_brier": brier_score_loss(
                held_out, np.full(len(test), labels.mean())
            ),
        },
        "ncaa_ws": stats,
        "positive": int(y.sum()),
        "negative": int((y == 0).sum()),
        "train": len(train),
        "test": len(test),
        "preprocessing_fields": len(cols),
        "max_abs_coefficient_delta": float(np.max(np.abs(diff))),
        "max_abs_test_logit_delta": float(np.max(np.abs(logits))),
    }


def research_replay(frame):
    """Earlier WS/48 study only. Deliberately preserve its pre-split imputation."""
    y = frame["ws_48_pro"].gt(0).astype(int)
    if frame.ws_48_pro.isna().any() or y.sum() != 386:
        raise ValueError("Unexpected research outcome population")
    x = frame.drop(columns=["ws_48_pro"])
    filled = pd.DataFrame(
        SimpleImputer(strategy="median").fit_transform(x), columns=x.columns
    )
    corr = filled.corr().abs()
    keep = ~corr.where(np.triu(np.ones(corr.shape), k=1).astype(bool)).gt(0.95).any()
    train, test, labels, actual = train_test_split(
        filled.loc[:, keep], y, test_size=0.2, random_state=42
    )
    ranking = RandomForestClassifier(random_state=42).fit(train, labels)
    selected = (
        pd.Series(ranking.feature_importances_, index=train.columns)
        .nlargest(8)
        .index.tolist()
    )
    paper = [
        "pg_2p%",
        "adv_stl%",
        "pg_fg%",
        "pg_pts",
        "pg_sos",
        "adv_trb%",
        "adv_ast%",
        "pg_tov",
    ]

    def replay(names):
        forest = RandomForestClassifier(
            random_state=42,
            n_estimators=200,
            max_depth=10,
            min_samples_split=2,
            min_samples_leaf=4,
            bootstrap=True,
        )
        forest.fit(filled.loc[train.index, names], labels)
        held = filled.loc[test.index, names]
        hard = forest.predict(held)
        return dict(
            inputs=names,
            accuracy=accuracy_score(actual, hard),
            confusion_matrix=confusion_matrix(actual, hard).tolist(),
            historical_auc_using_classes=roc_auc_score(actual, hard),
            auc_using_probabilities=roc_auc_score(
                actual, forest.predict_proba(held)[:, 1]
            ),
        )

    return dict(
        target="ws_48_pro > 0",
        n=len(frame),
        positive=int(y.sum()),
        historical_method=replay(selected),
        printed_feature_names=replay(paper),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "repository", type=Path, help="local ncaaw-to-wnba-success checkout"
    )
    parser.add_argument(
        "--research",
        action="store_true",
        help="Reconstruct only the earlier professional WS/48 study",
    )
    args = parser.parse_args()
    eda, frame = read_history(args.repository)
    if args.research:
        print(json.dumps(research_replay(frame), indent=2))
        return
    print(
        json.dumps(
            {
                "revision": REVISION,
                "source_comparison": compare_sources(args.repository, eda),
                "historical_reconstruction": refit(frame),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
