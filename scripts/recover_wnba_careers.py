"""Read the pinned historical workbooks from Git. No checkout or network needed."""

import argparse
from io import BytesIO
import json
from pathlib import Path
import subprocess

import pandas as pd

REVISION = "bce93017d231f3e5f9a2657ebc4f9b3de4d806c4"
PROJECT = Path(__file__).resolve().parents[1] / "projects/wnba_success"
CATALOG = PROJECT / "fixtures/college_careers_v1.json"
SCHEMA = json.loads((PROJECT / "model/feature_schema.json").read_text())
SELECTED = [name.removeprefix("num__") for name in SCHEMA["selected_features"]]
CONTEXT = [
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
]

# Independently checked college, last season and career points. Never infer
# college exit from WNBA debut. The Colliers are two distinct additional examples.
RECORDS = [
    (
        "Breanna Stewart",
        "UConn",
        2016,
        2676,
        "https://uconnhuskies.com/news/2016/6/28/Breanna_Stewart_Wins_2016_Honda_Cup",
    ),
    (
        "Napheesa Collier",
        "UConn",
        2019,
        2401,
        "https://uconnhuskies.com/sports/2022/5/16/uconn-womens-basketball-career-stats",
    ),
    (
        "Aliyah Boston",
        "South Carolina",
        2023,
        1942,
        "https://www.wnba.com/webview/player/1641648/aliyah-boston",
    ),
    (
        "Charli Collier",
        "Texas",
        2021,
        1167,
        "https://texaslonghorns.com/sports/2017/4/14/texas-1000-point-scorers",
    ),
]


def historical_awards(value):
    """Reproduce modeling.py's exact AP substring and comma list rules."""
    items = value.split(",") if isinstance(value, str) else []
    count = 0
    for item in items:
        if "AP" in item:
            prefix = item.split("x")[0].strip()
            count += int(prefix) if prefix.isdigit() else 1
    return count, len(items)


def read_history(repo):
    def read(name):
        content = subprocess.check_output(
            ["git", "-C", str(repo), "show", f"{REVISION}:{name}"]
        )
        return pd.read_excel(BytesIO(content), sheet_name="Sheet1")

    identities, model = read("eda.xlsx"), read("model_df.xlsx")
    # The model workbook has no player IDs. Require the paired columns to
    # match row for row, including nulls. Height changed during preprocessing.
    shared = identities.columns.intersection(model.columns).drop("height")
    pd.testing.assert_frame_equal(identities[shared], model[shared], check_exact=True)
    awards = identities["awards"].map(historical_awards)
    if list(awards) != list(zip(model.AP_count, model.award_count, strict=True)):
        raise ValueError("Historical award counts do not match the source strings")
    return identities, model


def recover(identities, model):
    colleges = {}
    for player, school, year, points, citation in RECORDS:
        matches = identities.index[
            (identities.player_name == player)
            & (identities.college_team == school)
            & (identities.adv_season == "Career")
        ]
        if len(matches) != 1:
            raise ValueError(f"Ambiguous or missing career for {player} at {school}")
        idx = matches[0]
        features = model.loc[idx, SELECTED + CONTEXT]
        if features.isna().any() or features.tot_pts != points:
            raise ValueError(f"Incomplete or conflicting record for {player}")
        team = colleges.setdefault(school, {"players": {}})
        team["players"][player] = {
            "end_year": year,
            "row": int(idx) + 2,
            "reference": citation,
            "features": features.to_dict(),
        }
    return {
        "version": "college-careers-v1",
        "repository": "atklaus/ncaaw-to-wnba-success",
        "revision": REVISION,
        "sources": ["eda.xlsx", "model_df.xlsx"],
        "sheet": "Sheet1",
        "colleges": colleges,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "repository", type=Path, help="local ncaaw-to-wnba-success checkout"
    )
    parser.add_argument(
        "--write",
        action="store_true",
        help="regenerate the four curated college careers",
    )
    args = parser.parse_args()
    identities, model = read_history(args.repository)
    catalog = recover(identities, model)
    if args.write:
        CATALOG.write_text(json.dumps(catalog, indent=2, allow_nan=False) + "\n")
    elif json.loads(CATALOG.read_text()) != catalog:
        raise SystemExit("The bundled careers differ from the historical records")
    print(
        f"Verified {len(RECORDS)} college careers and {len(model)} paired historical rows."
    )
    # Descriptive audit of the old labeled population only. Never use this
    # NCAA field to train or score a professional outcome.
    labeled = model.loc[model.adv_ws.notna(), SELECTED]
    print("Selected fields observed per labeled record")
    print(labeled.notna().sum(axis=1).value_counts().sort_index())
    print("Missing values by feature")
    print(labeled.isna().sum())
    print("Coverage by recorded debut year")
    print(pd.crosstab(identities.debut_year, labeled.notna().sum(axis=1)))
    print("Pearson correlations with absolute value >= 0.9")
    correlations = labeled.corr()
    for i, name in enumerate(SELECTED):
        for other in SELECTED[i + 1 :]:
            coefficient = correlations.at[name, other]
            if abs(coefficient) >= 0.9:
                print(f"{name} / {other} {coefficient:.6f}")


if __name__ == "__main__":
    main()
