# DataBuilds redesign: discovery and migration proposal

> This is the historical discovery snapshot. Start with the [product vision](PRODUCT_VISION.md)
> and [implementation roadmap](ROADMAP.md) for current direction. See the
> [implementation handoff](IMPLEMENTATION.md) for the local application and evidence,
> the [backlog](BACKLOG.md) for open work and the [release plan](RELEASE.md) for rollback.

**Date:** December 17, 2026. **Status:** proposed for review, no application rewrite started.

Build an editorial React site alongside the existing Streamlit application. Start with Home, Work, About, a small Lab index, and one substantive DataBuilds platform case study with lineage inspection. Keep the working demos at `/app/*` while migrating them individually. The first slice does not need FastAPI, a database, or an architecture configurator.

The existing work is worth keeping. The larger gaps are presentation, verifiable claims, repeatable validation, and inconsistent runtime boundaries. Rewriting all the projects before launching the new identity would delay the strongest part of this redesign.

## Scope and confidence

Inspected `atklaus/streamlit-portfolio` at `484d4be9d914ef4fd8267ff14feb0b8c0ec7e1a1`. The local checkout was clean and GitHub's `master` resolves to the same commit. Work is in a separate local clone on `discovery/databuilds-redesign`. The original checkout, deployment files, cloud storage, and model artifacts were not edited.

Repository inventory covers all **197 tracked files**, including **110 Python files**, nine page modules, nine dbt models, four workflows, the Worker, Docker/Fly configuration, tests, dependencies, project fixtures, and model artifacts. [repository-inventory.json](repository-inventory.json) records imports, direct Streamlit coupling, and model checksums. Source review followed active paths through each project, telemetry, storage, and batch processing; this is not a security or statistical model audit.

Read the current `databuilds-v2-concept.html` from saved files, version 1, and the dark/mobile reference metadata and extracted content. The HTML/CSS is the visual reference. A rendered prototype comparison and full mobile/keyboard audit remain open. Visually inspected the published homepage, platform, WNBA loading state, landscape page, and Reference Cleaner; inspected controls on all three published Lab pages. The published homepage also renders as a single column at 375px, but that is not a complete responsive audit.

**Local browser validation is incomplete.** Starting Streamlit on `127.0.0.1:8501` failed with sandbox `PermissionError` at socket bind. Package downloads also failed DNS resolution. Used cached packages and Streamlit AppTest instead; this is a useful partial functional baseline, not a production-equivalent run. No Docker build, R2/Iceberg integration, live scraping validation, or full dbt build was performed. GitHub returned no push workflow runs for this commit, which does not establish whether earlier/scheduled runs succeeded.

## What exists today

| Area | Implementation | Implication |
| --- | --- | --- |
| Runtime | `app.py`, hidden `st.navigation`, nine `pages/*` modules, Python package also named `app/` | Keep paths stable initially. No React or API implementation currently exists. |
| Public delivery | Cloudflare Worker proxies `/app/*` to Fly; serves selected SEO/static objects from R2 | A natural seam for a static React site without replacing Streamlit. |
| Homepage | Both `static/index.html` and the Streamlit home page | Consolidate editorial content in the new site when released. Published `/` redirected to `/app/` during inspection, so the static route is not proven active. |
| Platform explorer | Fetches public dbt manifest/catalog/run results, filters models, shows details, embeds dbt/GX docs | Reuse the lineage interpretation and artifact format, replace the UI. |
| WNBA | Serialized sklearn pipeline + feature schema + offline catalog; most code lives in a 1,476-line page | Extract services before adding API routes. Preserve predictions during migration. |
| Landscape | TensorFlow SavedModel, separate OpenCV/NumPy preprocessing, cached model orchestration in page | Reuse preprocessing and artifact, validate compatibility before changing runtime. |
| Reference Cleaner | Pure Python parsing, normalization, matching, clustering, merge/apply modules, CLI, three tests; 1,084-line UI | Strongest candidate for the first complete React/FastAPI product migration. |
| Lab | Game of Life, ellipse overlap, Happy Prime have separate domain implementations | Keep as Lab. Do not force the full case-study framework onto each. |
| Analytics | Buffered event JSONL.gz + session Parquet, R2 landing, DuckDB Iceberg loader, dbt tables/tests/docs | Preserve storage paths and schemas. Validate the serving and publication chain before claiming it is healthy. |
| Deployment | Python 3.10 Docker image; Fly `/app` service; CI pushes to `master` deploy automatically | Do not push planning work to `master`. Preview and release changes need their own reviewed scope. |

The README describes a lean, precomputed-artifact runtime, but the code is more mixed. The telemetry admin queries an attached Iceberg catalog, and `shared/duckdb_client.py` opens a local writable warehouse connection cached by Streamlit. `lib/analytics/marts.py` offers a separate published-Parquet reader, but the admin page does not use it. The publisher exists without a workflow invocation. Resolve this mismatch rather than layering another serving abstraction over it.

### Reuse and Streamlit coupling

The inventory finds 30 Python files importing Streamlit directly, including optional secret lookups inside storage/catalog helpers. The important boundaries are:

| Code | Reuse approach |
| --- | --- |
| `projects/bibclean/{io,normalize,match,apply}`, `canonicalize.py`, `merge.py` | Reuse core algorithms. Extract orchestration and review/export logic from the page; replace global config mutation with explicit options. |
| `projects/landscape_img/inference.py` | Reuse decode, resize, tiling and aggregation. Model load, caching, device selection and result shaping still live in the page. |
| `pages/2_wnba_success.py`, `shared/utils.py` | Extract scraping, parsing, feature preparation, inference and explanation into project functions. Replace `st.cache_*`, session state, warnings and `st.stop()` with explicit inputs/results at the boundary. |
| Lab domain modules in `projects/` | Reuse selectively with correctness checks. Their Streamlit pages carry unnecessary model/scraping imports. Browser execution may be simpler for future Lab UIs. |
| `lib/storage/io.py`, `paths.py`, `lib/telemetry/schema.py`, `privacy.py` | Keep formats and useful functions. Storage config currently has an optional `st.secrets` fallback; inject config when reused by the API. |
| `shared/telemetry/*`, `shared/duckdb_client.py`, `shared/settings.py` | Session, cache, secrets and error UI are framework-coupled. Reuse schemas/privacy rules, not the Streamlit session lifecycle in FastAPI. |
| `app/layout`, `app/shared_ui`, `app/ui`, `shared/seo.py`, transition shell | Legacy presentation. Rebuild using the new design; do not translate CSS selectors targeting Streamlit internals into React. |

## Functional and testing baseline

The historical record is [baseline.json](baseline.json). Reproduce into a fresh file from a disposable checkout with `python docs/redesign/baseline_probe.py --output /tmp/databuilds-local-baseline.json` after installing an appropriate environment. The probe disables telemetry, .env loading and Streamlit secrets for app probes, uses WNBA offline inputs, records partial failures, and restores the sitemap that normal startup regenerates. It refuses to overwrite historical output. Environment differences are measured; external limitations can be supplied with `--context-note`. A nonzero exit signals findings, not necessarily an aborted probe. It is a discovery utility, not a replacement CI gate.

| Check | Observed result |
| --- | --- |
| `poetry check --lock` | Passes with Poetry metadata deprecation warnings. |
| Current CI's test command | Three Reference Cleaner tests pass. CI ignores the root `tests/` directory. |
| Full existing tests | **16 pass, 1 fails**. `test_apply_page_meta_passes_absolute_social_image_url` mocks a two-argument `page_url`; production code now calls three arguments. |
| Compile check | Passes under available Python 3.12.8. Does not certify the supported Python 3.10/3.11 runtime. |
| Home + navigation | AppTest entrypoint and navigation to WNBA, Cleaner and three Lab pages complete without errors. |
| WNBA prediction | Offline fixture `Aaliyah Boston`: class 0, probability `0.026568039601457`; actual shipped artifact loaded. This proves execution, not model quality. |
| Cleaner single-export workflows | Scopus: 5 documents, 19 distinct references, 14 clusters. WoS: 4 documents, 16 references, 11 clusters. Both reach processed state and expose four download controls. |
| Cleaner cross-file merge | Existing core test passes, but assertions are weak. Mode B UI, manual review edits, and downloaded byte round trips remain unverified. |
| Lab | Game of Life runs; ellipse sample executes; Happy Prime returns the expected answer for 13. Separate boundary probe incorrectly labels 0 and 1 prime; negative/non-numeric inputs raise. |
| Landscape | Local initialization blocked by missing OpenCV; TensorFlow inference untested. Published page renders upload/results panels and visibly shows a session-state/default-value warning. |
| Platform | Local artifact fetch blocked by DNS. Published model table and inspector render; UI reports 7 models and February 19, 2026 run artifacts, versus 9 SQL models in current source. Freshness and deployed version are unresolved. |
| Admin | Disabled page stops with “Not available.” When enabled in a fresh process, fails opening the absent local warehouse before catalog validation. No credentialed query was attempted. |
| Sitemap | Existing validator passes for the generated nine URLs. This does not establish canonical/redirect correctness. |

Actual local environment includes Python 3.12.8, Streamlit 1.50.0, DuckDB 1.4.0, sklearn 1.7.2, NumPy 1.26.4 and pandas 2.2.1. The lockfile specifies Streamlit 1.54.0 and DuckDB 1.4.4; Python must be `>=3.10,<3.12`. These differences limit the baseline. No package upgrades were written to project configuration or lockfiles.

## Findings to address

1. **Validation misses real code paths.** CI runs only three tests and compiles only `app`, `pages`, `projects`, and `shared`, excluding `app.py`, `lib`, scripts and pipelines. Fix the stale test double, run all existing tests, and add targeted parity checks around code as it is extracted.
2. **Analytics automation has diverged.** `analytics.yaml` has its entire trigger block commented out; `analytics_pipeline.yml` runs on push/manual, with its schedule commented out. `telemetry_iceberg_nightly.yaml` is scheduled but pins DuckDB **0.10.3**, versus **1.4.4** in the lock, and does not run event rollup or the raw loader. Do not re-enable schedules without understanding the intended ownership and costs.
3. **Published quality evidence is not a meaningful gate.** GX checks a placeholder `mart_example` using `hsqi_suite`; the script returns success on missing dependencies/errors and CI also uses `|| true`. Prefer dbt tests for current telemetry models; retain GX only for a specific unmet need.
4. **Python compatibility is broader than the compile result.** `analytics/pipelines/publish_dbt_marts.py:36` puts escaped quotes inside an f-string expression, syntax only supported starting in Python 3.12. The helper therefore conflicts with the declared runtime. This is a source-level finding supported by Python's PEP 701 documentation, not a Python 3.10 execution result. It is not invoked by the current workflows.
5. **WNBA needs an honest result contract.** If probability extraction fails, `run_prediction` substitutes 0.65 or 0.35. Remove that behavior when extracting the service: return probability unavailable or a typed error. Current holdout metrics are hardcoded in the page, and this repo does not contain a reproducible training/evaluation pipeline for the shipped artifact. Keep target definition and provenance separate from verified evaluation evidence.
6. **Cleaner options are process-global.** The UI temporarily mutates `projects.bibclean.config`. Concurrent requests could interfere. Pass explicit per-run options before exposing it through FastAPI. Temporary upload/export paths also need owned cleanup. Threshold defaults differ between the UI and core config, and `value or default` treats a requested threshold of zero as missing.
7. **Admin visibility is not authentication.** The page uses an environment flag, not a user authorization check. Keep it disabled publicly unless an actual access boundary is verified; do not turn it into a public API during migration.
8. **There is cleanup potential without a broad dependency upgrade.** `streamlit-option-menu` has no imports; `extra-streamlit-components` is used only by unreferenced `shared/cloud_functions.py`; `DateTime` is distinct from the stdlib `datetime` imports. Validate removals. TensorFlow, Keras and OpenCV belong to the landscape runtime, not every future API request. Keep serialization-compatible sklearn/TensorFlow pins until artifact parity is established.

Other cleanup candidates: dormant `lib/telemetry_store.py`, the legacy telemetry implementation re-exported by `shared.logging`, stale DigitalOcean copy, unused imports in Lab pages that pull in sklearn and scraping dependencies, an unexposed job-prep script with undeclared DOCX/PDF dependencies, and tracked generated dbt metadata/log files. Remove only after checking references and any external use; do not combine deletion with the first visual release.

## Visual direction and content

The prototype is a good foundation: restrained green and neutral tokens, a strong typographic hero, an engineering diagram, one prominent platform story, schematic product previews, and compact Lab rows. Carry over hierarchy, rhythm and color relationships, not its monolithic HTML/CSS implementation.

Its navigation only covers Work, Lab and About. Extend the design for Stack and Notes when those sections have substantive content. On narrow screens use a proper menu rather than squeezing six links into the existing row. Implement system theme preference, persisted choice, keyboard focus, reduced motion, skip navigation, contrast checks and a mobile inspector sheet. The prototype's theme toggle is session-only and its philosophy buttons change explanatory text without changing the drawing; decide whether diagram emphasis should also follow selection.

Use task-specific layouts. Cleaner should center on input, match review and export; landscape on image evidence and tile inspection; WNBA on selection, outcome and feature context. Avoid exposing GPU/back-end settings as prominent end-user choices without a user benefit. The homepage diagram can remain a small accessible SVG; do not load React Flow just to render it.

Support Explore, Under the Hood and Evaluation only when each has substance. A project registry can declare which are available. Preserve WNBA's current top-quartile career-impact definition until a separate modeling decision changes it. Do not silently relabel it as “makes the WNBA.” Show published metrics as reported historical results until linked to a versioned evaluation artifact.

The Stack concept should communicate judgment, not become a vendor catalog. Begin later with one architecture and two curated profiles, local and a small hosted deployment. Mark conceptual components versus tested/runnable components. Separate open-source software, proprietary managed services, license costs and hosting costs. Cloudflare R2 and Fly are existing services, not proof of an entirely free/open stack.

## Proposed architectural decisions

All decisions below are proposals for review, not implemented changes.

| Decision | Recommendation and reason | Revisit when |
| --- | --- | --- |
| Rendering | React + TypeScript + Vite via React Router framework mode, static prerender for editorial routes. Searchable HTML and per-route metadata without an always-on Node server or custom SSR framework. | Personalized server rendering has an actual use case. |
| State | Local component state and URL parameters first. TanStack Query for remote product data once it exists. Do not duplicate router loaders and Query caching for the same resource. | A concrete cross-page state requirement appears. |
| Components | Tailwind tokens and selective shadcn/Radix primitives for menu, tabs, dialogs, inspector. Own a small visual vocabulary; no standalone design-system package. | Multiple consumers genuinely share components. |
| Diagrams | SVG for small static explanations; lazy-loaded React Flow for selectable lineage/architecture with a text/list alternative. Read-only graphs initially, no editor or graph database. | Users need to author and persist graphs. |
| API | One FastAPI application, Pydantic boundary schemas, explicit project services and data adapters. Keep domain functions free of Streamlit/FastAPI. Add only for the first migrated interactive product. | Measured load or differing runtime needs justify separation. |
| Contracts | Generate TypeScript types/client from FastAPI OpenAPI; keep operation IDs stable and check generation drift in CI. Avoid separate hand-maintained TS request schemas. | Runtime client validation is needed at a specific untrusted boundary. |
| Content | Repo-owned Markdown and typed project metadata. No CMS, search service or content database initially. | Editing volume or collaborators make Git a real obstacle. |
| Data | Keep dbt, DuckDB, R2, existing telemetry fields and model artifacts. First lineage UI consumes a small sanitized, versioned static snapshot, with source revision and generation time. | A live API is needed for private or frequently changing data. |
| Deployment | Preview locally/static first. Later use the existing Cloudflare/R2 static seam; keep `/app/*` on existing Fly deployment. Add one small Fly API app only when the product API is ready. | Operations or costs demonstrate a better alternative. |

No Kubernetes, microservices, Redis/Celery, vector database, graph database, generic repository layer, plugin system, task orchestrator, or monorepo build framework is justified by the current requirements. CPU-heavy requests can start with bounded synchronous execution and strict input limits. Add background jobs only after measured work exceeds a reasonable request budget.

### Proposed repository structure

Add directories beside the legacy application. Do not relocate all existing code first.

| Path | Ownership |
| --- | --- |
| `web/` | New React/Vite application with its own package manifest and lockfile. |
| `web/app/routes/` | Editorial routes and product route composition. |
| `web/app/components/` | Shared shell, typography, menus, selective UI primitives. |
| `web/app/features/` | Platform explorer and, later, individual interactive products. |
| `web/app/content/` | Notes, project metadata and curated architecture profiles. |
| `web/app/styles/` | Theme tokens, typography and layout rules. |
| `web/app/api/` | Generated client/types when FastAPI is introduced. |
| `api/` | Later FastAPI entrypoint, routers, Pydantic schemas and request adapters. |
| `projects/<project>/` | Existing domain code and artifacts, gradually adding `service.py` and focused data-access modules as needed. No empty layers. |
| `lib/storage/`, `lib/telemetry/` | Preserve reusable storage/schema functions; remove implicit Streamlit config reads only when those modules are shared with the API. |
| `analytics/`, `scripts/`, `workers/` | Existing batch and delivery tooling. Change in separate, scoped work. |
| `app.py`, `app/`, `pages/`, `shared/` | Legacy Streamlit application maintained throughout coexistence. |
| `docs/redesign/` | Discovery, baseline, proposed decisions and backlog. |

Keep current Poetry tooling for legacy code. Introduce minimal API dependencies without TensorFlow by default when the API lands, with explicit optional runtime groups. Do not use this redesign as a reason to switch Python package managers.

### Routing and release boundaries

| Route | Proposed owner | Migration constraint |
| --- | --- | --- |
| `/`, `/work`, `/about`, `/lab` | Prerendered web output | Legacy links stay explicit. Unknown routes must return a real 404. |
| `/work/databuilds-platform` | New case study + read-only lineage | Snapshot clearly dated; not labeled live. No full raw manifest or telemetry payload in client assets. |
| `/stack`, `/notes/*` | Web, when content is ready | No empty published sections. |
| `/app/*` | Existing Streamlit/Fly | Preserve direct links, uploads, WebSocket upgrade and health endpoint. |
| `/api/v1/*` | Later FastAPI | Reserve the prefix; do not implement a placeholder backend. |
| `/assets/*`, `/data/*` | Versioned web artifacts | Same-origin data avoids assuming public R2 CORS is configured. |

The current Worker redirects nearly every extensionless non-`/app` path to Streamlit. Before releasing the new site, explicitly serve new web routes ahead of that legacy rule; use a finite legacy mapping, not a catch-all redirect. Transfer ownership of all five SEO publisher keys at cutover: `index.html`, `sitemap.xml`, `robots.txt`, `og-image.png` and `favicon.ico`. Otherwise an analytics push could overwrite the homepage, routing metadata or branding. These are release prerequisites, not changes made this session.

Use a separate preview host/prefix and versioned static releases, then a single release pointer/selection for cutover and rollback. Do not put the new bundle under the existing `/app` namespace or overwrite dbt/GX docs. Preserve the old homepage until preview checks and independent review pass. Rollback should select the prior static release without rebuilding or changing Streamlit.

## Recommended first implementation scope

Two reviewable PRs, with no production deployment in either:

**1. Baseline and development conventions.** Fix the SEO test double, include all existing tests and Python source directories in verification, establish the supported interpreter environment, document a single verification command, and add deterministic fixture coverage for the platform artifact adapter. Do not repair the whole analytics platform as a prerequisite for static editorial work.

**2. Editorial shell and platform story.** Build Home from the prototype, Work and Lab indexes linking to existing demos, About from confirmed public facts, and one DataBuilds platform case study. Add a read-only lineage graph with selectable node inspector and a synchronized accessible model list from a sanitized snapshot. Header/footer, light/dark themes, mobile navigation and inspector behavior establish reusable conventions.

Acceptance: content is present in prerendered HTML; URLs deep-link and refresh; all old demo links still resolve; 375/768/1440px layouts and keyboard interactions are verified; API/ML dependencies are absent from the site build; graph code is lazy-loaded; source date and snapshot status are visible; no fabricated live metrics or empty Evaluation tab; independent review and targeted automated checks pass. Production Docker/Fly/Worker settings and analytics schedules remain unchanged in these PRs.

Next, migrate Reference Cleaner end to end with per-request configuration, typed contracts and fixture parity. Then extract WNBA; migrate landscape after the TensorFlow/runtime and preprocessing baseline is reproducible. Stack and Notes can develop as focused editorial work alongside these, beginning with one thoughtful reference architecture and one substantial essay rather than a large library of placeholders.

Priorities, dependencies and done criteria are in [BACKLOG.md](BACKLOG.md).

## Independent review and handoff

An independent source review confirmed the main findings and accepted the first implementation scope. Four review corrections were applied: all five SEO assets now have cutover ownership, historical browser observations are protected from reproduction output, the probe records per-check/partial failures, and app probes explicitly disable dotenv and Streamlit secrets. Re-review found no remaining blockers in those fixes. The updated probe then completed all checks with zero probe-level errors; the same existing test failure and environment-dependent page failures remain recorded.

Only discovery documents, evidence and the reproduction utility were added. No application source, dependency lockfile, model, workflow, infrastructure or deployment setting was changed; nothing was committed, pushed or deployed. The original checkout remains clean. The next implementation session should begin with D01/D02, then the bounded static preview, not a full application rewrite.

## Primary technical references

- [React Router rendering strategies](https://reactrouter.com/start/framework/rendering): static prerender can generate route HTML/data at build time.
- [Vite SSR guidance](https://vite.dev/guide/ssr.html): native SSR is a low-level interface; no custom SSR plumbing is proposed here.
- [FastAPI generated clients](https://fastapi.tiangolo.com/advanced/generate-clients/): OpenAPI provides the source for TypeScript client generation.
- [React Flow accessibility](https://reactflow.dev/learn/advanced-use/accessibility): keyboard support still requires appropriate node/edge configuration and usable labels.
- [Python 3.12 PEP 701 changes](https://docs.python.org/3.12/whatsnew/3.12.html#pep-701-syntactic-formalization-of-f-strings): backslashes in f-string expressions were not allowed in earlier Python versions.
- [Streamlit AppTest](https://docs.streamlit.io/develop/api-reference/app-testing/st.testing.v1.apptest): simulated app execution is distinct from browser verification.
