# Accepted DataBuilds redesign roadmap

Updated December 17, 2026. Philosophy: **Better data. Better intelligence.**
Navigation: **Work, Stack, Notes, Lab, About**, with the brand linking Home.

## Baseline and release safety

Discovery `8e2d6b9` and baseline `0a4beeb` are committed and locally integrated
into `redesign/integration` after independent review. SEO regression fixed; CI
covers root regressions; scheduled DuckDB matches lockfile 1.4.4. All five shared
site documents/branding assets have explicit publishing ownership. Analytics no
longer invokes the site publisher, which is dry-run unless `--publish` is supplied.

21 regression tests pass in the available environment. Supported Python 3.10/3.11
and credentialed catalog integration remain release prerequisites. No production
push, deployment, workflow dispatch, data publication or schedule re-enablement.

## Application foundation

Prepared on `redesign/application-foundation`:

- React, TypeScript, Vite and React Router, with static editorial route rendering.
- Shared tokens, responsive shell/navigation, system/light/dark themes and the
  prototype-based homepage with an interactive engineering diagram.
- Work, Stack, Notes, Lab and About have real destinations. Upcoming work is
  described honestly, without pretending explorers or essays already exist.
- Minimal FastAPI/Pydantic liveness endpoint and schema-driven export code.
  Project endpoints arrive with their actual project migrations.
- Maintained Streamlit destinations remain under `/app/*`. Existing data paths,
  model artifacts and production delivery stay unchanged.
- Unified verification coordinates legacy Python, an independent API interpreter
  and web checks. No new infrastructure service is introduced.

**Foundation runtime checks pass in the current workspace.** The normal lockfile,
contract export, supported legacy and API checks, type checks, Vite build and
real browser QA are verified. Isolated hosted preview and independent release
review remain outstanding.

## Current implementation status

The earlier sandbox blocker is resolved for local development in the current
workspace. Foundation runtime verification, Stack, the sanitized dbt-source
Platform explorer and first Notes essay are implemented. A bounded full-stack
Reference Cleaner and browser-native Lab are also implemented. Existing Streamlit
destinations remain accessible for advanced workflows and unmigrated models.
The owner-only hosted preview remains blocked; no production cutover has occurred.
See [IMPLEMENTATION.md](IMPLEMENTATION.md) for the exact verification evidence.

## Major deliverables after the foundation

| Order | Deliverable | Bounded first scope |
| --- | --- | --- |
| 1 | Interactive Open Data & AI Stack explorer | One architecture with local and small hosted profiles, selectable components, alternatives and concrete tradeoffs. Distinguish open source, managed services, operating costs and tested deployment claims. |
| 2 | DataBuilds Platform case study and lineage | Sanitized artifact contract, provenance/freshness, model selection and contextual inspector. Distinguish source snapshots from deployed evidence. |
| 3 | Reference Cleaner full-stack migration | Explicit per-run options, typed API, upload/sample -> review -> export, fixture and download parity. |
| 4 | Remaining project migrations | WNBA, landscape and Lab in focused increments. Model fallback, evaluation reproducibility, preprocessing and experiment correctness belong to those migrations. |
| 5 | Engineering essays and production cutover | Substantive Notes, versioned evidence, reviewed routing/asset ownership transfer, canonical/404 checks and rollback rehearsal. |

Independent review and appropriate automated verification apply per increment.
Production cutover remains separate from foundation preview work.
