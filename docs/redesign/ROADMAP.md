# DataBuilds roadmap

Updated December 19, 2026. The accepted direction remains **Better data. Better intelligence.** The brand links Home. Navigation stays Work, Stack, Notes, Lab and About. Preserve the existing typography, layout, theme controls and responsive shell during functional migration.

## Implemented on the application branch

| Increment | Outcome |
| --- | --- |
| Discovery and release safety | Retain the original inventory, six artifact digests, publishing ownership and supported DuckDB baseline. Analytics cannot publish the root site assets. |
| Application foundation | React, TypeScript, Vite, React Router, ten prerendered routes and a combined FastAPI preview. The shared OpenAPI contract covers actual project requests, results and redacted POST errors. |
| Stack, Platform and Notes | Keep the two curated Stack profiles, searchable source lineage, provenance, documented quality definitions and the first essay. Claims about deployed freshness require separate evidence. |
| Reference Cleaner | Scopus, WoS and multi-file workflows, advanced settings, DOI and reference deduplication, filtered manual decisions, conflict detection and downloadable outputs. |
| Prediction tools | Original WNBA and landscape artifacts behind typed endpoints. Reproduce sample and live WNBA inputs, explain missing data and limit image work with measured inference batches. |
| Lab and navigation | All three experiments run locally in the browser. Known Streamlit URLs resolve to the replacement pages. The admin app stays private. |
| Data and release boundary | Opt-in session and submission logging, local DuckDB checks against the existing dbt SQL, finite redirects, preview and production metadata, opt-in origin selection and a documented rollback. |

## Remaining sequence

1. **Local design feedback.** Use [the combined preview](http://127.0.0.1:4173/) and the [page audit](IMPLEMENTATION.md#page-audit). Keep design revisions in a subsequent review cycle.
2. **Independent verification.** Run the full browser matrix and assistive-technology checks in a permitted environment. Build and measure the Linux container. Confirm the single-process operating limits, edge protections and telemetry recovery requirements.
3. **Isolated rehearsal after authorization.** Use an owner-only origin, controlled data and an isolated catalog. Verify actual upload/download behavior, edge routing, old bookmarks, session reconciliation and rollback. Keep all five root assets under one release owner.
4. **Production decision.** Review the exact candidate image, Worker selection and evidence. Obtain explicit approval for cutover. Preserve the current Streamlit deployment through the rollback window. Retire legacy code only when parity and rollback evidence permit it.

Further model evaluation needs versioned labels, split definitions and reproducible metrics. Pipeline health and GX publication need actual run evidence. Neither belongs in the public UI until verified.

See [implementation and test results](IMPLEMENTATION.md), [backlog](BACKLOG.md) and [release plan](RELEASE.md). This branch has no production release authorization.
