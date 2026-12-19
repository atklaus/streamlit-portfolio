"""Show college profiles in the legacy application without serving the retired classifier."""

import os

import pandas as pd
import streamlit as st

from app.layout.header import page_header
from projects.wnba_success import review, service
from shared.settings import get_settings
from shared.telemetry import page_guard

with page_guard(os.path.basename(__file__)):
    if get_settings().safe_mode:
        st.warning(
            "Safe mode is enabled. This page is disabled to reduce memory usage."
        )
        st.stop()

    page_header("WNBA Elite Impact", page_name=os.path.basename(__file__))
    st.info(
        "WNBA predictions are unavailable. The retired classifier learned college career "
        "Win Shares from college statistics. Its output cannot establish professional impact."
    )
    st.subheader("Compare college careers")
    rows = {}
    sources = {}
    for school, team in review.COLLEGES.items():
        for name, entry in team["players"].items():
            key = f"{name} · {school} · through {entry['end_year']}"
            stats = entry["features"]
            observed = sum(
                field.removeprefix("num__") in stats
                for field in service.SCHEMA["selected_features"]
            )
            rows[key] = {
                "Games": stats["pg_g"],
                "Points per game": stats["pg_pts"],
                "Rebounds per game": stats["pg_trb"],
                "Assists per game": stats["pg_ast"],
                "Field goal percentage": f"{stats['pg_fg%']:.1%}",
                "Archived model inputs": f"{observed} of 20",
            }
            sources[key] = entry["reference"]
    chosen = st.multiselect("College profiles", list(rows), default=list(rows)[:2])
    if chosen:
        st.dataframe(pd.DataFrame({key: rows[key] for key in chosen}).astype(str))
        for key in chosen:
            st.markdown(f"[{key}]({sources[key]})")
    st.caption(
        "The original study examined the separate outcome of WNBA Win Shares per 48 minutes."
    )
    paper = service.ROOT / "assets/Predicting_WNBA_Success.pdf"
    st.download_button(
        "Download the original study", paper.read_bytes(), paper.name, "application/pdf"
    )
