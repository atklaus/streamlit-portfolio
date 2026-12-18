# Prioritized implementation backlog

Proposed December 17, 2026. Discovery only is complete to the limits described in [README.md](README.md). No item below is represented as implemented.

## First scope: establish the baseline, then build the new front door

| ID | Priority | Work | Depends on | Done when |
| --- | --- | --- | --- | --- |
| D01 | P0 | Reproduce the baseline on supported Python with locked dependencies | Environment permitting installs and localhost | All 17 existing tests run; known failure reproduced; landscape upload/inference, local browser navigation and current workflows assessed. Record any remaining environment blocks. |
| D02 | P0 | Repair verification coverage and the stale SEO test double | D01 for final validation | CI runs `tests` and `projects/bibclean/tests`; supported-Python compile covers entrypoint, lib, pipelines and scripts too. Fix any confirmed syntax incompatibility in scoped follow-up. Document one developer verify command. |
| W01 | P1 | Scaffold `web/` with React/TypeScript/Vite and React Router static prerender | Review of proposal | Locked dependencies; lint/typecheck/build commands; editorial content in initial HTML; no runtime Node server or API required. Existing application paths remain intact. |
| W02 | P1 | Implement editorial shell, tokens and Home | W01 | Prototype hierarchy preserved; light/dark/system theme, persisted preference, skip link, keyboard menu, readable typography; no generic dashboard chrome. |
| W03 | P1 | Work, Lab and About content | W02 | Real project descriptions, direct legacy demo links, verified contact/background facts. No invented adoption, model quality or employer-confidential case-study claims. No empty Stack/Notes links. |
| P01 | P1 | Sanitize platform artifact into a small versioned contract | D02 | Allowlisted nodes/edges/columns and source metadata; no raw telemetry, secrets, macro source, compiled SQL or arbitrary storage URLs. Fixture checks for source/model/test nodes, missing catalog/run data, stable IDs and dangling dependencies. Clearly distinguish repository versus deployed snapshots. |
| P02 | P1 | Platform case study + selectable lineage | P01, W02 | Real architecture narrative, read-only graph and contextual inspector, URL selection/deep link, model search/list and mobile sheet. Timestamp/staleness visible; no manufactured live status. No backend needed. |
| W04 | P1 | Automated and independent verification of the preview | W03, P02 | Lint/typecheck/build, artifact adapter tests, browser smoke for navigation/deep links/keyboard/inspector, targeted accessibility checks and visual review at 375/768/1440px in both themes. Reviewer findings resolved or explicitly recorded. |

W01 through W04 are the recommended first user-visible implementation. Do not bundle FastAPI, project rewrites, dependency removal, analytics repairs, publishing, or a Stack configurator into this change.

## Separate analytics and release tracks

These can proceed independently of the static preview. Analytics health must be resolved before displaying a claim of current pipeline health. Release items are required before any production cutover.

| ID | Priority | Work | Done when |
| --- | --- | --- | --- |
| A01 | P1 | Decide analytics workflow ownership | One intended entrypoint/schedule documented; DuckDB/dbt versions aligned and integration-tested; duplicate/disabled workflows deliberately retired or retained. No blind schedule re-enablement. |
| A02 | P1 | Verify where dbt relations are actually materialized and served | Trace raw catalog -> transformed relation -> publication -> consumer. Resolve `r2_iceberg.analytics` schema-name rewriting versus catalog references and local warehouse persistence. Update README to match evidence. |
| A03 | P1 | Make artifact publication and freshness explicit | Verify publisher under supported Python, choose published Parquet versus catalog reads for public serving, add metadata with build/revision/time, stale/missing states, and fail on publication failure. Validate with a non-production storage prefix. |
| A04 | P2 | Replace placeholder quality checks | Remove unused GX checkpoint/dependencies or replace with specific validated checks not covered by dbt. No green quality indicator when checks never ran. |
| R01 | P1, release gate | Define static preview/release ownership | New web output has a separate preview target and versioned release prefix. Explicit ownership for `index.html`, `sitemap.xml`, `robots.txt`, `og-image.png` and `favicon.ico` prevents analytics from overwriting the site. R2 dbt/GX namespaces unaffected. |
| R02 | P1, release gate | Update Worker routing in a separate reviewed change | Web route allowlist served before legacy redirects; unknown route 404, finite legacy mapping, immutable hashed assets and revalidated HTML; `/app` redirect, WebSocket, multipart uploads, health and SEO routes verified. |
| R03 | P1, release gate | Rehearse cutover and rollback | Previous release selectable without rebuilding; sitemap/canonicals/OG metadata checked; old project URLs still work. Obtain final deployment approval only after a concrete preview is ready. |

## Product migrations

| ID | Priority | Work | Done when |
| --- | --- | --- | --- |
| B01 | P1, after first preview | Extract Reference Cleaner orchestration | Explicit immutable run options replace module mutation; zero thresholds handled deliberately; temporary files owned/cleaned; parsing/matching/export functions callable without Streamlit. |
| B02 | P1 | FastAPI + Pydantic and generated TypeScript contracts | Small router/service adapter; stable operation IDs, generated client drift check; file count/size/record limits, clear invalid-input errors, bounded execution. No generic repository abstraction or job queue. |
| B03 | P1 | Cleaner React review workflow | Upload/sample -> configure -> match review -> export; Scopus/WoS/merge output parity, explicit manual decisions and consistent config. Browser upload/download round trips and two concurrent option sets verified. |
| N01 | P2 | Extract WNBA data access, features and inference | Same offline outputs and feature ordering; missing-feature contract, request timeout/fallback and model/version provenance explicit. No invented probability if model scoring fails. Live scraping tested separately. |
| N02 | P2 | WNBA Explore / Under the Hood / Evaluation | Clear target population and top-quartile definition; versioned evaluation evidence with split/cohort/class balance and limitations. Hardcoded metrics labeled as historical until reproduced. Keep original paper as methodology history. |
| L01 | P2 | Landscape model/runtime parity | Supported interpreter installs TF/OpenCV; known image fixtures, numeric ranges, tile coverage, tiny/extreme-aspect inputs and upload bounds verified. Keep artifact hashes; separate pipeline changes from framework upgrades. |
| L02 | P2 | Landscape React experience | Image-first layout, meaningful tile inspector and results. Remove visible Streamlit warnings in maintained legacy version separately. Runtime options only where useful; benchmark warmed/cold inference and memory before optimizing. |
| X01 | P3 | Lab migration and correctness | Fix Happy Prime 0/1/invalid inputs before presenting it as an explanation; check Game of Life rule fixtures and ellipse validation/convergence. Prefer browser-side simulations where simpler, preserving the text-seeded RNG as an intentional experiment. |

## Content and simplification

| ID | Priority | Work | Done when |
| --- | --- | --- | --- |
| S01 | P2 | First Stack architecture | One curated open data architecture with local and small hosted profiles. Separate tested from conceptual parts; explain compute/storage/serving ownership and tradeoffs. No universal tool compatibility engine. |
| C01 | P2 | First evergreen Note | A specific engineering argument grounded in this site, such as batch artifacts versus request-time compute, with one useful interactive explanation if it earns its place. |
| C02 | P2 | Case-study/evaluation convention | Problem, constraints, architecture, decisions, evidence, limitations and source revision. Explore/Under the Hood/Evaluation are capability-based, not mandatory empty tabs. |
| T01 | P2 | Split runtime dependency groups | Lightweight API/core; optional landscape inference; test tooling outside main runtime; analytics separate. Preserve serialization pins and verify install/build per target. |
| T02 | P3 | Remove confirmed dormant code and dependencies | Import/reference review, fixture parity and image build verify removals of unused menu/cookie/cloud helpers, duplicate telemetry readers, stale generated files and imports. No sweeping Python upgrade. |
| T03 | P2, before new public endpoints | Keep telemetry private and compatible | Existing event fields and partitions preserved. Browser/backend ownership prevents double pageviews/submissions; no raw uploads logged; local development cannot send production telemetry. Do not expose admin queries without real authentication. |

## Verification convention for subsequent changes

Use one branch or worktree per reviewable slice. Keep the current Streamlit behavior as a parity reference. Run focused domain tests for changed behavior, the existing full suite, supported-Python compile and import checks, and the web checks relevant to the slice. Add golden fixtures at extraction boundaries rather than duplicating implementation details in tests. Run independent review before merging and summarize what was actually validated, including blocked integrations.

Freeze a source/artifact revision for each comparison. Do not treat a successful HTTP response, a green workflow with skipped checks, a rendered graph, or model execution as evidence of data freshness or model quality.
