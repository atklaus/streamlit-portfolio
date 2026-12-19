# Notes in progress

These are working outlines. Keep them out of the public index until Adam has reviewed the text and evidence.

## Building the data platform behind this website

**How many visits should one page view and two clicks count as?**

1. Follow the [local telemetry fixture](../../api/tests/test_telemetry.py) through a page view and a repeated WNBA request. Show where the action ID suppresses a duplicate and why that guarantee ends at a process restart.
2. Put the three event names beside the session snapshot. Trace [the daily count](../../analytics/dbt/models/marts/fct_sessions_daily.sql) from distinct nonblank session IDs to the choice of snapshots first, then events.
3. Remove the snapshot for one day. Compare the figure on the report with the [reconciliation model](../../analytics/dbt/models/marts/fct_sessions_daily_comparison.sql). When does a mismatch warrant investigating?

Use the synthetic tour, never visitor records. Separate scheduled configuration, local execution and any dated evidence of a hosted run.

## When DuckDB is enough

**Can I investigate a questionable report on my laptop?**

1. Start with a local Parquet snapshot and normalized events. Show how the [integration test](../../api/tests/test_telemetry.py) creates an in-memory database and substitutes local source tables.
2. Follow the same query from an ad hoc check into the [staging model](../../analytics/dbt/models/staging/stg_website_events.sql). Explain what dbt adds once several queries depend on one another.
3. Design a repeatable experiment across several file counts. Record input bytes, cold and warm elapsed times and peak memory. Compare a scheduled report with the different problem of serving simultaneous edits.

Publish timings only after collecting them with a pinned engine and described hardware. Link to the Stack builder's local and hosted profiles.

## Parquet versus Iceberg for a personal project

**If the data is already in Parquet, what am I adding by using Iceberg?**

1. Draw a single daily file, a set of files and a table snapshot. Ask what two readers see during a rewrite.
2. Walk through [the loader](../../scripts/load_telemetry_to_iceberg.py), including the common-column insert and how an extra incoming field can be skipped. Explain what a successful insert leaves unverified.
3. Compare restoring a file with recovering a catalog and referenced objects. List the operational work attached to retained snapshots and changing schemas.

Build an isolated fixture for a schema change before claiming how a particular DuckDB and catalog combination behaves.

## Moving from Streamlit to React and FastAPI

**Which parts of a prediction should stay identical when the interface changes?**

1. Follow a player selection in [the original page](../../pages/2_wnba_success.py). Identify the inputs that cross the new [FastAPI boundary](../../api/wnba.py).
2. Trace a failed response through [the typed client](../../web/src/api/client.ts). Compare browser state, server validation and the reusable Python calculation.
3. Explain how [offline parity fixtures](../../scripts/wnba_parity.py) and the [rollback plan](RELEASE.md) answer different questions. Ask Adam which tradeoffs mattered most in practice before writing the personal conclusion.

## What makes a prediction useful?

**What question does a career Win Shares estimate actually answer?**

1. Define the 22.425 threshold and historical cohort from the [model handoff](IMPLEMENTATION.md). Compare that target with the separate question of draft selection.
2. Choose one bundled player. Show original and imputed inputs, then use a bounded hypothetical change to explain the difference between a contribution and a causal claim.
3. Separate [agreement with the earlier model](../../api/tests/test_wnba.py) from performance on unseen players. Sketch a season-based evaluation with a fixed follow-up window and a calibration plot.

Before publishing any performance figure, identify the original split, check career follow-up and obtain the labeled outcomes.
