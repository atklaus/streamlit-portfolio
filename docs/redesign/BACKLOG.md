# DataBuilds implementation backlog

Updated December 17, 2026 to reflect the accepted scope. This backlog and
[ROADMAP.md](ROADMAP.md) supersede the implementation order in the historical
[discovery report](README.md). Prepared source is not a verified deliverable.

## Baseline and release safety

| ID | Priority | Status | Acceptance/evidence |
| --- | --- | --- | --- |
| D01 | P0 | Partial environment validation | Supported Python, locked dependencies and local browser workflows remain required. Six offline workflows execute successfully through AppTest; local socket binding and normal package installs are blocked. |
| D02 | P0 | Locally integrated, `0a4beeb` | SEO mock verifies `/app`; CI includes root regressions; compile covers entrypoint, lib, scripts and pipelines. 21 tests pass in available Python 3.12.8, outside the supported range. |
| D03 | P0 | Locally integrated, `0a4beeb` | Scheduled DuckDB matches lockfile 1.4.4; drift regression protects it. Credentialed catalog compatibility is not yet verified. |
| R01 | P0 | Locally integrated, `0a4beeb` | Site documents/branding belong to explicit site releases; analytics cannot invoke the publisher; default CLI does no network writes even with credentials configured. |
| D04 | P0 | Complete locally, `8e2d6b9` | Reviewed discovery documentation committed/integrated without a production push. |

## Foundation, current branch

| ID | Priority | Status | Acceptance |
| --- | --- | --- | --- |
| F01 | P1 | External install/typecheck/build reported passing at `670ec8e` | Regenerate and commit the normal npm lockfile in the working workspace. Do not hand-author a fake lockfile or replace Vite to claim a build. |
| F02 | P1 | Source/type/SSR checks pass; browser QA blocked | Tokens, responsive navigation, theme persistence/system preference, prototype-based homepage. Verify 375/768/1440px, hydration, keyboard interactions, theme changes and reduced motion in the real browser. |
| F03 | P1 | Both API tests and contract generation externally reported passing | Regenerate/commit OpenAPI and TS type, then run contract drift check. Keep the API environment independent; no speculative project endpoints. |
| F04 | P1 | Partly verified | Unified command runs supported locked legacy, independent API and web checks. Legacy: 21 pass on unsupported Python locally. External workspace reports Python 3.11, 12 web tests, Vite/API checks and HTTP for six routes passing. Full supported legacy verification and final CI remain open. |
| F05 | P1 | Blocked | Isolated preview deployment with no production bindings/domain. Private Site registered, not deployed; source Git host cannot be resolved. Temporary React component snapshot is a local review artifact, not a Vite bundle. |
| F06 | P1 | Source review fixes applied | Reviewer corrections for route normalization, theme initialization, keyboard order, ARIA labels and verifier environments are applied. Complete runtime/build review before integration. |

## Open Data & AI Stack explorer (implemented)

| ID | Priority | Work | Acceptance |
| --- | --- | --- | --- |
| S01 | P1 | One architecture, two profiles | Local and small hosted deployment assumptions/ownership; no universal compatibility engine. |
| S02 | P1 | Architecture and inspector | Lazy-loaded graph, keyboard/list alternative, URL selection, mobile inspector and meaningful alternatives/tradeoffs. |
| S03 | P1 | Verify claims | Distinguish conceptual/runnable profiles, licenses, managed-service costs and operating effort. |

## Platform case study and lineage (source snapshot implemented)

| ID | Priority | Work | Acceptance |
| --- | --- | --- | --- |
| P01 | P1 | Sanitized artifact contract | Allowlisted nodes, edges, columns, timestamps and revision; no secrets, macro source, compiled SQL, telemetry or arbitrary object URLs. |
| P02 | P1 | Case study and lineage | Search/select/inspect models, accessible list, mobile sheet, stale/missing states and distinction between source/deployed snapshots. |
| A01 | P1 | Pipeline evidence | Resolve workflow ownership and actual raw -> transform -> publication -> consumer behavior before claiming health. Do not blindly re-enable schedules. |
| A02 | P2 | Quality evidence | Replace or remove placeholder GX checkpoint after validating dbt coverage; never show green for checks that did not run. |

## Reference Cleaner (bounded workflow implemented)

| ID | Priority | Work | Acceptance |
| --- | --- | --- | --- |
| B01 | P1 | Extract orchestration | Immutable run options, no module-global mutation, deliberate zero thresholds and owned temporary-file cleanup. |
| B02 | P1 | Typed project API | Real upload/review/export contracts, stable operation IDs, generated client, input limits and bounded execution. |
| B03 | P1 | Review interface | Scopus/WoS/merge parity, explicit manual decisions, concurrent option isolation and browser upload/download byte checks. |

## Remaining migrations, essays and cutover

| ID | Priority | Work | Acceptance |
| --- | --- | --- | --- |
| N01 | P2 | WNBA services/UI | Preserve offline results and feature order; remove synthetic probabilities; define missing-feature/error contracts. Deferred from foundation. |
| N02 | P2 | WNBA evaluation | Versioned reproducible evidence, target/cohort definition and limitations. Deferred from foundation. |
| L01 | P2 | Landscape | Runtime/artifact parity, tile coverage, extreme/tiny inputs and upload bounds before optimization. |
| X01 | P3 | Lab | Rule/correctness fixtures, valid input handling and simple browser-side execution where appropriate. |
| C01 | P2 | Notes | Specific essays and explanations grounded in the actual work; no invented evaluation/adoption claims. |
| C02 | P2 | Case-study convention | Explore / Under the Hood / Evaluation only where each has substantive evidence. |
| T01 | P2 | Targeted simplification | Separate runtime needs and remove confirmed dormant code after parity checks; no broad refactor. |
| T02 | P2 | Telemetry | Preserve fields/partitions, prevent duplicate events, keep uploads out of logs and require authorization for admin queries. |
| R02 | Release gate | Public ownership/routing transfer | Move all five shared assets together; finite legacy mapping, true 404s, caching, `/app` upload/WebSocket/health and canonicals verified. |
| R03 | Release gate | Cutover/rollback | Reviewed deployment and prior-release selection rehearsed, then final production approval. |


## Current status correction

The historical F01–F06 environment-blocker wording above is superseded by the
current verification entry in IMPLEMENTATION.md. Local runtime F01–F04 pass;
F05 private hosted preview and F06 independent release review remain open.
S01–S03 are implemented as curated, conceptual profiles with source links, not
an exhaustive runtime compatibility engine. P01–P02 implement a parsed,
allowlisted source snapshot; deployed pipeline evidence (A01–A02) remains open.
B01–B03 implement the new bounded API workflow, tested sample/upload/review/export;
advanced legacy controls and legacy-global configuration cleanup are still open.
X01 implements browser Life, Happy Prime and a simplified seeded ellipse demo.
C01 includes the first essay. N01–N02, L01, T01–T02, R02–R03 remain open.
