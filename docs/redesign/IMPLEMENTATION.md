# Implementation handoff

December 17, 2026. Production has not changed.

## Resume in another workspace

Use the GitHub branch `redesign/application-foundation`. This handoff includes the
discovery documentation, baseline fixes and foundation source. Resume dependency
installation and runtime/browser verification below; do not repeat discovery.
The local checkpoint IDs recorded here identify the original implementation work.
If GitHub publication recreates commit metadata through the connected service,
use the published branch head as the handoff revision; its file tree must match
the local source exactly.

Local virtual environments, `node_modules`, package caches, temporary previews and
credentials are excluded. There is intentionally no npm lockfile or generated API
contract until normal installation and export succeed in the receiving workspace.

## Independent verification reported after handoff

Adam reported successful verification in another workspace at GitHub commit
`670ec8edd87aa718804535df5e512e50f26c32a0`:

- Normal npm installation, TypeScript checks, all 12 frontend tests and the Vite
  production build passed.
- Python 3.11 installation, both API tests and API contract generation passed.
- Local HTTP requests succeeded for all six editorial routes.

These are reported results from that workspace, not new checks performed in this
restricted session. The generated npm lockfile and API contracts were not pushed.
Regenerate and commit those normally in the working workspace. Do not repeat
discovery or rebuild the existing foundation.

Remaining foundation acceptance: desktop/tablet/mobile browser review, hydration,
keyboard navigation, theme persistence, supported locked legacy regression tests,
final CI/unified verification, independent runtime review and an isolated preview.
Then continue Stack, Platform, Cleaner, remaining migrations, essays and release
readiness in the roadmap order. Production cutover still requires explicit approval.

This conversation's execution session was checked again after the expanded request:
npm/PyPI/GitHub shell DNS still fails, localhost binding is denied, and Python 3.11
is not on its PATH. The working workspace's access has not transferred to this
session. Resume execution in that workspace; the GitHub source branch is the shared
handoff. Do not bypass the current session's permission controls.

## Branch publication safety

The default branch's four workflow files were checked before handoff. CI and Fly
deployment accept pushes to `master`; the Fly job also explicitly requires that
ref and event. Analytics accepts pushes only to `main` or `master`. Nightly
telemetry accepts schedule/manual events; the older analytics trigger is disabled.
Publishing `redesign/application-foundation` matches none of these push triggers.
Do not open/merge a production change or dispatch a workflow for this handoff.

GitHub recorded a failed run for the existing triggerless `analytics.yaml` during
branch publication. The Actions jobs endpoint returned zero jobs, so no pipeline,
publication or deployment job executed. This workflow file is unchanged from
`master`; do not confuse that failure with a completed foundation verification run.

## Integrated baseline

Discovery `8e2d6b9` and baseline `0a4beeb` are locally integrated into
`redesign/integration`. The canonical checkout is untouched. No production push,
workflow dispatch, model/data publication or deployment occurred.

21 regression checks pass. Independent review found no blocker; both test-strengthening
suggestions were applied. Actual supported Python 3.10/3.11 and DuckDB 1.4.4 catalog
compatibility remain unverified. Cached runtime: Python 3.12.8, DuckDB 1.4.0.

## Foundation source

`redesign/application-foundation` contains six editorial routes, tokenized styling,
responsive navigation, system/light/dark preference and the interactive engineering
diagram. Existing demos use explicit `https://databuilds.dev/app/*` links. Static
rendering and client routing share the same page components and normalized paths.

The finite editorial output uses Vite's client/server build and a small prerender
step. It needs no always-on Node server. The small shell uses plain CSS tokens;
Tailwind/shadcn/Radix remain selective options for richer product interactions.

The API contains only Pydantic-typed liveness at `/api/v1/health`, plus schema export
code. Dependencies are independent of legacy ML/Streamlit packages. No database,
storage client, authentication or background-job scaffold was added. Generated
contracts are pending real FastAPI installation, not hand-authored substitutes.

## Checks performed

- `.venv/bin/python scripts/verify.py --allow-unsupported-python --legacy-only`: 21 tests pass.
- A fresh AppTest probe completed all six offline workflows after the baseline changes.
- Cached TypeScript 5.5.3 checked actual Pages, Layout, Architecture and server code.
- `node web/scripts/test.mjs`: 12 checks pass, including six route renders, H1/ARIA
  targets, trailing slashes, not-found output, menu order and legacy destinations.
- Independent source review corrections applied: route/case normalization, theme
  initialization, menu keyboard order, Work label and independent API verification.
- All six model artifact hashes still match discovery.

## Blocked validation and preview

Shell registry DNS and localhost socket binding are blocked. The user updated
settings, but a subsequent normal check still found `ENOTFOUND` for npm/PyPI and
`Operation not permitted` for localhost. Escalation was rejected by host policy
because sandbox approvals and permission requests are disabled. No workaround
should bypass those controls.

Vite build/type checks, API execution and contract generation passed in the other
workspace as reported above. Browser hydration, accessibility/responsive QA,
committed generated files and the full supported verification gate remain open.
No fake npm lockfile or replacement Vite implementation has been committed.

A self-contained HTML snapshot was generated from the actual React components and
cached React runtime, with a review-only hash-navigation adapter. It is not the
Vite bundle. The browser rejects `file:` URLs, so it was not visually inspected.
The artifact is `.preview/databuilds-foundation-preview.html` (ignored by Git).

An isolated private Site was registered as
`appgprj_6b249c7dd7e08191a51a8015932d1602`, but **was not deployed**. Its source Git
host cannot be resolved here. Reuse this ID if publication continues; no production
bucket, domain, credentials or telemetry was attached.

Foundation remains unmerged pending the blocked checks. Reopen/refresh execution
with registry access and localhost enabled, then:

```
cd web
npm install
npm run verify
cd ..
python3.10 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
api/.venv/bin/python -m api.export_contracts
poetry run python scripts/verify.py
```

Commit the normally generated npm lockfile after successful installation/build.
Finalize new web/API CI checks with verified inputs, inspect the real preview, then
publish only to the isolated private target. Existing expanded legacy CI stays in
place. Do not merge into a production-deploying branch while verification is open.

## Current workspace verification (December 17, 2026)

The earlier environment blocker is resolved in this workspace. Normal npm
installation and Python 3.11.18/Poetry locked legacy installation completed.
The generated npm lockfile, OpenAPI contract and TypeScript contract are included.
`scripts/verify.py --browser` passed: supported legacy regressions (21), both
FastAPI tests and contract drift, TypeScript, 12 frontend tests, Vite prerender
and 6 real Chromium browser tests (all six routes at 375/768/1440px, hydration,
theme persistence, reduced motion, keyboard navigation and diagram interaction).
The normal Playwright CDN download was unavailable; the real Chromium executable
from the npm-packaged browser was used through the optional
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` override. CI uses standard Playwright installation.
This is runtime verification, not a deployed preview or an independent reviewer
sign-off. Production remains untouched.

## Stack, platform and Notes increment

The open stack explorer now distinguishes workstation and small hosted profiles,
seven selectable layers, managed costs and software/model licenses, with links to
official sources. Profile and layer selection is shareable in query parameters.
The native CSS architecture and button flow are intentionally simpler than a graph
library for this finite, keyboard-accessible diagram.

The platform page uses a generated, allowlisted source snapshot (11 nodes).
The local target disables Iceberg models; use the actual configured target for
a credential-free parse, which does not run models or connect to production:

```
dbt parse --project-dir analytics/dbt --profiles-dir analytics/dbt --target iceberg --target-path /tmp/databuilds-dbt-iceberg --no-partial-parse
python scripts/generate_lineage.py /tmp/databuilds-dbt-iceberg/manifest.json
```

The public artifact includes reviewed labels, selected documented column names,
dependencies, parse time and a digest of dbt sources. Tests reject unreviewed
dependencies and source fingerprint drift. No deployed freshness/quality assertions
or runtime data are included. Notes contains the first essay, Better data is an AI
strategy. Unified verification passed 24 Python, 2 API, 13 frontend and 9 real
browser tests on all seven editorial routes. The owner-private Site remains
unpublished: source preparation failed even with the installed trust bundle.

## Reference Cleaner and Lab increment

The React Cleaner supports Scopus CSV, WoS TXT, combined exports, predefined
samples, explicit numeric thresholds (including zero), manually approved candidate
pairs, and download of cleaned files, mapping CSVs, reviewed pairs and summary.
The independent FastAPI runtime uses the existing parsing and matching code. The
new stateless service takes immutable run options with no writes to module-global
configuration; it owns temporary file cleanup, bounds request size, documents,
references, candidate lists and concurrent operations. Export recomputes against
the exact same inputs and options, validated by an operation fingerprint. The old
Streamlit page and its advanced controls remain available until complete parity.
No new data store, account model or model-serving dependency was introduced.
OpenAPI and generated TypeScript contracts are drift-checked in verification.

The three Lab experiments run in React without API infrastructure: Conway's Life
(toroidal boundaries), Happy Prime (correct handling of 1 and invalid inputs), and
a deterministic Monte Carlo overlap of congruent ellipses. The latter deliberately
uses a seeded numerical PRNG and simpler geometry than the original War and Peace
generator; the original remains linked. All existing Streamlit routes stay intact.

### Run the branch locally

Install the frontend from its lockfile and the API in its own Python 3.11 environment:

```
cd web && npm ci && npm run build && cd ..
python3.11 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
api/.venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

In a second shell, run `npm --prefix web run preview` and open
`http://127.0.0.1:4173`. The preview proxy forwards API requests. Use
`npm --prefix web exec playwright install chromium` before browser verification.
Run the unified verifier in the supported legacy environment with `--browser`;
it launches both Vite preview and the API. No production services are used.

Remaining: full advanced Cleaner options/legacy UI config isolation, WNBA
model-correct API and evaluation, full landscape inference migration with
resource/coverage validation, original ellipse feature parity where useful,
isolated hosted preview, independent review, and production routing/rollback.

Final local verification for the Cleaner/Lab increment: 24 legacy/source tests,
7 API tests, 17 frontend checks, 12 Chromium browser tests over eight routes,
TypeScript/OpenAPI drift and production Vite build all passed. Desktop Home,
Stack, Platform and Cleaner plus dark mobile Stack were visually reviewed.
The WNBA legacy page also no longer synthesizes a probability or converts an
uncalibrated decision score into one; two targeted checks confirm positive-class
ordering and unavailable/invalid probability handling. This is a narrow
correctness improvement, not the WNBA migration/evaluation.

## ML migration preparation

The existing WNBA offline workflow was executed through Streamlit AppTest using
the shipped classifier under supported locked Python. It returned a finite
positive-class probability, without errors. The fallback cannot manufacture a
probability if the trained model does not provide one.

Landscape full-coverage preprocessing previously allowed an extremely thin image
to upscale beyond its long-edge budget. It now caps scaling and pads only the
short dimension when needed for complete model-sized tiles. Two new tests confirm
bottom/right coverage, tiny images and bounded extreme panoramas. The shipped
TensorFlow model loaded and produced finite normalized six-class predictions from
both a model-sized synthetic image and an extreme panorama (10 tiles). This is
a runtime/shape smoke test, not a model quality evaluation. Legacy/source
regression total after these targeted changes: 28 passing. Full WNBA and landscape
React/FastAPI migrations and production release remain open.
