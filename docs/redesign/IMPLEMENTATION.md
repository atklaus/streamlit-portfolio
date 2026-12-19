# DataBuilds implementation handoff

Updated December 19, 2026 on `redesign/application-foundation`. The local React and FastAPI migration spans `bcd7980` through `1c98321`. Production still uses Streamlit. See the [release and rollback plan](RELEASE.md) and [remaining work](BACKLOG.md). The [original discovery report](README.md) and its inventories remain historical records.

## Phase 2 applications

**December 19, 2026.** Work started from the clean `b149866` checkpoint. The [combined review build](http://127.0.0.1:4175/) uses a single preloaded worker on 4175. Other previews were already using 4173 and 4174. The [verification record](VERIFICATION.md#phase-2-verification) covers the comparison, engineering review and outstanding checks. The earlier entries below describe their own revisions.

| Application | What changed and why | Evidence and limits |
| --- | --- | --- |
| [Platform](http://127.0.0.1:4175/work/platform) | The dependency list now connects a 12-component map to a seven-step submission trace. Change a replay into two predictions or remove the session snapshot. Search 11 catalog entries by layer, name or field and follow six reviewed field relationships. | The [generator](../../scripts/generate_platform_trace.py) runs the recorder, serializers, normalizer and nine dbt models against synthetic data in local DuckDB. One or two submissions still produce one visitor. Removing the snapshot changes the source and the comparison delta. SQL, tests and local types are inspectable. Actual ingestion, catalog writes, run history and freshness remain outside the demo. |
| [Stack](http://127.0.0.1:4175/stack) | Two fixed examples became six editable profiles covering local, hosted, lakehouse, streaming, document search and larger teams. The guide explains its choices. Try switching storage, then compare the changed query engine with the original. Share only validated choices. | [Rules](../../web/src/content/stackPlanner.ts) and [tool references](../../web/src/content/stack.ts) are separate. Tests enumerate 266 valid setups and 1,080 sets of answers. The profiles are hypothetical. Links and dated terms distinguish runtime licenses, model terms, metered services and upkeep. No throughput or bill is predicted. |
| [WNBA](http://127.0.0.1:4175/work/wnba-elite-impact) | The single prediction now supports search, matched stat scales, comparison with another player and changing two missing inputs. The server evaluates 45 combinations of awards and defensive rebounds with the fitted pipeline. Reset restores the original. Inspect signed log-odds, medians and the intercept. | Four baseline probabilities still agree within 1e-12. The [follow-up investigation](WNBA_INVESTIGATION.md) identifies 133 of 532 records reaching 22.425 NCAA career Win Shares. This historical behavior at `ce291fb` cannot support a WNBA forecast. Scenarios are sensitivity checks on sparse examples. Live AP field casing and the original model remain unchanged. |
| [Landscape](http://127.0.0.1:4175/work/landscape-intelligence) | The upload and six means now include two credited samples, a keyboard and pointer tile inspector, source crops, opacity, boundaries, class filters and measured timing. Each tile reuses the actual inference window and all six scores. | Full-frame parity, clipped edges, overlap, padding and decoder orientation are covered. The outline shows a tile in resized coordinates. The crop shows the corresponding source before padding. Overlapping colors show winning tile classes and cannot locate individual objects. The trained model and resource caps are unchanged. |
| [Cleaner](http://127.0.0.1:4175/work/reference-cleaner) | The Scopus, WoS and combined workflows gained a one-click review sample, normalized differences, scoring factors, preferred versions, undo, settings import and ZIP download. Changing options hides stale results until restored or reanalyzed. CSV cells that resemble spreadsheet formulas are prefixed with an apostrophe and counted. | Labeled fixtures cover DOI URLs and suffixes, missing identifiers and tied titles with conflicting DOIs. Ties stay separate. Repeated mapping IDs carry record numbers. Transitive conflicts are rejected. All three cleaned formats survive a second pass. Blocking and candidate limits can miss variants. Scores are similarities. Settings import excludes files and decisions. Undo is local to the current analysis. |
| [Lab](http://127.0.0.1:4175/lab) | A focused selector preserves each experiment and pauses inactive playback. Draw Life patterns, repeat seeded boards, change boundaries and check population history. Drag ellipse centers or foci, scrub sample prefixes and compare against exact areas when supported. Trace digit squares, pin paths and explore 50 numbers at a time. | All six original presets remain. Exact Life recurrence detection looks back 16 boards. Ellipse tests check equal-shape geometry and recover 486 of 2,500 hits from the original text sequence. The plot draws up to 800 points. Happy Prime tests cover cycles, factors and the billion limit. |
| [Notes](http://127.0.0.1:4175/notes#better-data-better-intelligence) | The approved essay has a stable anchor, article metadata, a reading column and a city/year example. Readers can see how different filters affect matching passages and the difference between counting documents and distinct projects. | All four filter combinations match the displayed SQL on five fictional documents. The browser filters locally. No external model is called. Unverified dates stay unset. [Five draft outlines](NOTE_DRAFTS.md) remain unpublished. |
| [Shared shell](http://127.0.0.1:4175/work) | Project pages offer a switcher and return link. Native disclosures support Escape, focus return and outside dismissal. Touch targets, mobile inputs, focus and forced colors were adjusted within the existing themes. Home and About keep their layouts. | Each app loads separately. The prerenderer preloads its entry and static imports. Tests check duplicate IDs, cross-page fragments, asset serving and route isolation. Shared CSS stays in one file. The [rendered review](VERIFICATION.md#rendered-review-and-corrections) covers both themes. Assistive technology checks remain open. |

## Editorial and UX refinement

**December 19, 2026 · Phase 1.** The integrated application through `39bb71d` is ready for local review. The [fresh combined preview](http://127.0.0.1:4174/) uses port 4174 because an existing process holds 4173. The [normal local run](#local-run) still defaults to 4173. Both model artifacts, the Streamlit rollback path, the generated API contract and the original analytics identifiers are unchanged.

- Home and Projects share [project descriptions and actions](../../web/src/content/projects.ts). Projects still uses `/work`. Landscape Image Classifier keeps `/work/landscape-intelligence`. The old section anchors, Lab fragments and Stack query parameters still work.
- The interactive diagram keeps all three explanations in one grid cell and exposes the selected one. Application introductions use smaller headings and tighter spacing than Home. Field borders use the existing muted token. Notes has a narrower reading column and keeps links to the tour and Stack after the essay. About uses the supplied public background and contact links.
- Platform and Stack distinguish the implementation from the two example setups. All 11 public lineage descriptions were revised without changing the parse timestamp, source digest, allowlist or dependencies. The date describes the existing source snapshot.
- WNBA names the basketball stats alongside the original codes. The 22.425 cutoff, historical cohort, missing values, live AP field caveat and missing holdout and calibration evidence remain visible. The classifier explains full coverage, the six labels, average scores and tile votes.
- Cleaner explains uploads, document and reference matching and the effect of each review decision. It keeps pair numbers stable across filters. At the original 85/85 settings there is no review interval. With the Scopus sample, auto-merge 100 and review 90 yield two pairs. A zero score can mean there was no candidate. The mapping doesn't claim a possible match on that basis. Lab retains the same calculations and identifies the sequence behind an estimate.

**Checks at `39bb71d`.** The unified check passed 96 tests on Python 3.11.18 and Node 25.9.0. The totals were 28 legacy and Cleaner core, 31 FastAPI, 33 web and Worker and 4 release. Python compilation, TypeScript, generated OpenAPI and TypeScript drift checks, both Vite builds, ten prerendered routes plus the 404, and the six artifact sizes and checksums passed. A separate local production-mode build with event markers passed all four release checks with runtime writes disabled. Preview retains noindex and event collection off. Added coverage includes the diagram selection, project actions, legacy tracking identifiers, fragment targets, zero-score mapping, five theme surfaces and social metadata.

The preloaded offline HTTP probe passed. Against the review server, all ten page titles, navigation, links, accessibility references and SEO fields checked out. Four WNBA sample results matched the saved classes, inputs and probabilities within 1e-12. The research PDF matched byte for byte. The photograph yielded 70 votes across six labels. Scopus and Web of Science fixture uploads produced four files each. Merging nine documents into six produced five files, and the review export recorded one merge and one keep decision in a separate run.

**Remaining review.** A separate reviewer checked the integrated source and prerenders. The 78 Playwright cases were discovered. macOS denied Chromium's Mach port registration, Firefox aborted at startup and the in-app browser denied loopback access. There are no new rendered screenshots for this revision. The [hosted results](VERIFICATION.md#hosted-results) and prior screenshots belong to `2414532`. Review the updated matrix at 375, 768 and 1440 pixels in both themes, real keyboard and download behavior, zoom and screen reader announcements under [F02, F04 and F06](BACKLOG.md#remaining-gates). The jsdom and token checks cannot establish layout or overflow. Live upstream, storage, deployment and rollback checks remain separate.

## Phase 2 handoff

The [product vision](PRODUCT_VISION.md) and [roadmap](ROADMAP.md) establish the direction and review process for product development. The [original verification record](#verification-record) covers the migration checkpoint.

**December 19, 2026 · Engineering checkpoint.** The [current verification record](VERIFICATION.md) documents 93 passing non-browser tests, the combined HTTP workflows, one shared WNBA model load and the proposed preloaded release worker. The release worker trades longer startup and higher idle memory for responsive endpoints during first use. At that checkpoint, browser screenshots, Linux execution, exact GitHub publication and isolated hosting checks remained open. See [subsequent CI evidence](VERIFICATION.md#hosted-results) for the published branch and current checks.

For each subsequent phase, add a short dated entry with the user outcome, the decision and its tradeoff, the checks performed and any remaining limitation. Link related backlog items and evidence. Leave earlier results tied to the revision that produced them.

## Local run

Use Python 3.11 and Node 22 or newer. The API and legacy project have independent Python environments. From the repository root, install once and build the preview.

```sh
python3.11 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
npm --prefix web ci
npm --prefix web run build
```

Start the combined application without a Vite or Streamlit server. Open [the local preview](http://127.0.0.1:4173/). The default build sets noindex and does not emit telemetry. Live roster lookup contacts Sports Reference only when selected. Set `WNBA_OFFLINE=1` to disable it.

```sh
TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 \
DATABUILDS_TELEMETRY=off api/.venv/bin/python -m uvicorn api.site:app \
  --host 127.0.0.1 --port 4173 --limit-concurrency 24 --no-access-log
```

To match the review worker, replace `api.site:app` in the command above with `api.site:warmed_site --factory --workers 1`. This initializes both models before the first health response. Keep the default command for lazy development startup.

For development see the [API guide](../../api/README.md) and [web guide](../../web/README.md). FastAPI owns the contract. Regenerate `contracts/openapi.json` with `api/.venv/bin/python -m api.export_contracts`, then run `npm --prefix web run contracts`. The verifier checks both generated outputs. The API dispatches only under `/api/` on the combined server. The page server serves the finite route set and assets, returns a genuine 404 for unknown paths and leaves API responses uncached.

## Page audit

This migration-era audit records the original behavior. See [Phase 2](#phase-2-applications) for subsequent changes. Each public legacy slug below works both at the root and under `/app/`. The release tests compare this list to the actual Python pages. `/app`, `/app/` and `/index.html` lead to Home.

| Original page | Public destination | Behavior and deliberate changes |
| --- | --- | --- |
| `0_home.py` | `/`, Projects, Stack, Notes and About | Keep the accepted shell, typography, theme controls, system preference, responsive navigation, interactive diagram, project cards, contact links and experiment links. Public links now go directly to React. |
| `1_landscape_img.py` | `/work/landscape-intelligence` | Preview, replace, remove, upload on demand, classify and compare six scores and tile votes. Retain full coverage. Sparse tiling and device diagnostics stay out of the public controls. |
| `2_wnba_success.py` | `/work/wnba-elite-impact` | Select season, college and player, score with the saved model, inspect raw inputs and signed contributions, read target and limitations and download the paper. Omit unsupported confidence bands and evaluation claims. |
| `3_data_platform.py` | `/work/platform` | Search and inspect reviewed dbt sources, dependencies and selected columns. Show the source date, fingerprint, quality definitions and project links. Raw manifests, invocation IDs, embedded reports and unverified run health stay out of the public release. |
| `4_game_of_life.py` | `/lab#life` | Six original presets plus Glider, start probability, random size 5–100, 1–100 generations per run, pause, step, reset and cell editing. The board wraps. Large boards use one keyboard-operable SVG control. |
| `5_ellipses.py` | `/lab#ellipses` | Two independent focal pairs, widths, rotated rendering and the original seed-20 War and Peace sequence. Retain the quick numeric-seed experiment. Invalid geometry gives a specific error. |
| `6_happy_prime.py` | `/lab#happy-prime` | Positive integers through one billion, digit-square sequence, cycle and primality. One is happy and is neither prime nor composite. |
| `8_bibliometrix_reference_cleaner.py` | `/work/reference-cleaner` | Both modes, advanced matching, deduplication, review decisions, mapping inspection and downloads. Per-run options replace mutable settings in both callers. |
| `9_telemetry.py` | No public route | The administrative app remains separate. No analytics query endpoint, Iceberg connection or admin navigation is included in the new service. Keep `MOD_ADMIN_ENABLED=false` on any public legacy deployment. |

## Prediction evidence

The serialized scikit-learn pipeline, schema, offline catalog and original PDF remain in `projects/wnba_success`. The target is reaching 22.425 WNBA career Win Shares, the 75th percentile among 532 players with a recorded outcome. Of those, 133 met the threshold. This target cannot answer whether a player will be drafted. The 99-column input includes derived shooting efficiency, PER, team and conference aliases, counts and missing values. The fitted pipeline imputes, scales and selects 20 features for logistic regression. The API exposes the class-1 probability only when the classifier supplies a finite valid value. An unavailable probability stays null.

The default sample roster makes the example reproducible and avoids an upstream call on page load. Samples are sparse illustrations and can require imputation for 18 of 20 selected inputs. Live season selection identifies the roster. The statistics come from Career rows and may include later games. The server resolves links from the roster, limits concurrent lookups to two, bounds source reads and caches up to 32 responses by hour. A failed lookup never silently substitutes sample data.

- All four [recorded predictions](../../api/tests/wnba_streamlit.json) came from the original Streamlit page. The API comparison checks feature names and raw values, classes and probabilities within an absolute tolerance of 1e-12.
- A replay of identical public season, team and player responses for 2026 South Carolina / Joyce Edwards matched all 99 raw inputs, 20 selected values, label and probability through Streamlit and the new service. A separate request through FastAPI matched the same result. This exposed a legacy case mismatch. Live `prep_df` lowercases `AP_count` to `ap_count`, so the stored schema imputes that field. The adapter preserves this and the UI discloses it. The aggregate award count remains available.
- `poetry run python scripts/wnba_parity.py` regenerates the offline fixtures. Inspect any diff before accepting it. `poetry run python -m scripts.wnba_live_parity` is an optional network comparison using a current roster. Network availability and roster contents can change. Neither check measures accuracy or calibration. No reproducible holdout accompanies the shipped artifact.

## Landscape measurements

Pillow checks image format, dimensions and animation before OpenCV decodes to RGB. The limit is a single still JPEG, PNG, BMP or WebP up to 25 MiB, 16 million pixels and 65,535 pixels per side. Request middleware enforces bytes even on chunked bodies and a 45-second read deadline. Only one classification runs per process. The saved TensorFlow model loads lazily. The existing proportional resize caps the long edge at 1,200. Narrow frames receive edge padding. The 150-pixel grid uses 30-pixel overlap and includes the last row and column, with at most 100 tiles. Each class score is the mean across the tiles.

Local CPU medians in milliseconds from `api/.venv/bin/python -m scripts.benchmark_landscape` use five timed calls after warming, seeded input arrays, two intra-op threads and one inter-op thread. Times exclude startup, network and decoding.

| Tiles | Existing preparation | Keras predict | Traced batches of 8 | Traced batches of 16 |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0.02 | 109.44 | 65.66 | 85.78 |
| 40 | 2.10 | 2367.13 | 2625.81 | 1857.19 |
| 100 | 1.93 | 6601.55 | 5818.05 | 7047.26 |

Keep the existing geometry. Use chunks of 16 up to 64 tiles and 8 above that. A single tile remains one call. The maximum absolute score difference observed in this comparison was 2.39e-7 or less. The 100-tile input array occupies 6.75 MB as uint8 plus a 2.16 MB float32 chunk instead of a 27 MB full float32 input. These sizes exclude the decoder and model activations. Benchmark results apply to this machine. A real 70-tile photograph matched the original full-frame Keras class and six mean scores within 1e-6. The older Streamlit sparse mode dropped partial tiles, so its predictions can differ from the full-frame results. The suite also runs tiny, tall, wide and portrait cases and rejects invalid, oversized or busy requests.

## Reference Cleaner and Lab

Cleaner accepts one export in Clean and up to five in Merge. The total is capped at 2 MiB decoded, 1,000 documents, 5,000 references, 1,500 distinct references and 500 review candidates. Two requests may run simultaneously. Each run owns its temporary directory and immutable configuration. Analyze and export recompute against a fingerprint of file bytes, suffixes, mode and settings. Uploaded filenames stay local. Stale, unknown and conflicting decisions are rejected.

The UI retains 85/85 as the original automatic and review thresholds. Lower review confidence to expose ambiguous matches. The core API retains 90/88 when omitted. Settings include document threshold, candidate cap, journal bonus, structured matching, initials, boilerplate, verbose mapping and optional per-document deduplication. Filter and decide Merge, Keep separate or Not sure. Export produces cleaned CSV or WoS text, reference mapping, decisions and a JSON summary, plus document mapping when merging.

Streamlit and API fixture checks at the UI thresholds matched 5 documents / 19 references / 14 clusters for Scopus and 4 / 16 / 11 for WoS. The combined 9 documents became 6. The document mapping matched the checked-in demo bytes. Concurrent runs with conflicting options returned their own results. Tests cover continuations, BOM, missing DOI, duplicate references, empty references and transitive conflicts.

Lab calculations stay in React. The original text generator can stall when the source is exhausted. A long offline probe was stopped. The browser reads a finite 10,000-draw sequence generated by `poetry run python -m scripts.generate_lab_samples`. The original 5,000-draw example produced 486 hits out of 2,500 points and 3.11 square units in both implementations. The numeric mode allows 50,000 points.

## Telemetry

Preview has two independent defaults blocking writes. See [RELEASE.md](RELEASE.md) for the build and runtime opt-ins. Random visitor IDs persist locally, tab sessions expire after 30 idle minutes, and each action has an ID. This changes visitor identity from the old header fingerprint. Treat cross-cutover unique-visitor trends accordingly. Page views retain legacy filenames and submissions retain project slugs. WNBA writes allowlisted, roster-validated inputs server-side. Other successful application actions carry only fixed event metadata and empty fields. Review, download and page rerenders generate no extra submissions. Validation errors exclude the submitted body.

The writer serializes snapshots and remembers 256 actions per session across 2,048 recent sessions. WNBA also suppresses identical repeats within two seconds. State is process-local and best effort. Restarts or eviction can lose deduplication and session counters. Failed writes do not fail user requests. The R2 paths, gzip JSONL, session Parquet, DuckDB 1.4.4, analytics SQL, schedules and dbt publishing ownership remain intact. The integration test used the real serializers, normalizer and six rendered dbt SQL models with local DuckDB sources. Daily session delta was zero and the repeated sample prediction yielded one submission. Credentialed Iceberg ingestion and hosted delivery remain unverified.

## Verification record

With supported Python 3.11 and installed web dependencies, run `poetry install --only main` for the legacy environment, then `poetry run python scripts/verify.py`. A local Python 3.11 environment populated from the lockfile can also run `.venv/bin/python scripts/verify.py`. The original migration run through `1c98321` passed the following checks. See the [engineering checkpoint](VERIFICATION.md) for the subsequent rerun.

| Suite | Passed | Evidence |
| --- | ---: | --- |
| Legacy, source and Cleaner core | 28 | Python compile and pytest |
| API | 30 | Real models, fixtures, limits, privacy, concurrency and analytics SQL |
| Web and Worker | 27 | Route rendering, React hydration and interaction tests in jsdom, axe rules, token contrast, algorithms and mocked origin switching |
| Built release | 3 | Legacy routes, metadata, sitemap, preview policy, links, caching, admin isolation and 404s |

TypeScript, generated contract drift, both Vite builds and all six inventory asset digests passed. The three release checks passed separately with production metadata and event opt-in enabled locally. The final preview was rebuilt with defaults. A loopback HTTP run checked all ten pages, health, redirect and admin behavior, a WNBA prediction, a combined Cleaner run with five files and the six-score image response.

**At the original checkpoint.** The 18 Playwright cases were enumerated. Local macOS process restrictions prevented browser startup and the managed in-app browser denied local navigation despite user permission. The current build still needs rendered desktop, tablet and mobile checks, visual review in both themes, actual download and keyboard checks and assistive-technology review. jsdom has no layout engine. The Docker engine was unavailable. Linux dependency resolution and the installed API dependency check passed. A clean temporary tree containing only the final Dockerfile stage’s copied files served both models, Cleaner, static resources and health without importing Streamlit on macOS. The image, isolated hosted preview, real edge rollback and live data integration have not run. Streamlit is retained as a comparison and rollback target.
