# Publishing ownership

Analytics and public-site publishing are separate release operations. No production
publication is part of the redesign baseline or foundation work.

| Surface | Current owner | Allowed write path |
| --- | --- | --- |
| `index.html`, `sitemap.xml`, `robots.txt`, `og-image.png`, `favicon.ico` at the public bucket root | Explicit legacy site release until cutover | `python scripts/publish_seo_static.py --publish`, run deliberately with the public bucket configured. Without `--publish`, the command only prints a dry run and creates no storage client. |
| `dbt_docs/latest/*`, `gx/latest/*` | Analytics | Existing analytics workflows. They no longer invoke the site publisher. |
| Telemetry, datasets, transformed data and models | Existing data pipelines | Existing data-specific jobs, paths and credentials. |
| `/app/*`, Streamlit uploads, WebSocket and health endpoints | Existing Fly application and Cloudflare proxy | Existing production deployment. No routing changes in foundation work. |
| New web assets and route documents | Redesign preview release | Separate preview origin, with no production storage binding, custom domain, credentials or publication to the existing public bucket. |

The lockfile is the Python dependency baseline. The scheduled standalone analytics
job pins DuckDB 1.4.4 to match it; a regression check rejects drift. The two Poetry
dependency groups retain their compatible range. Updating DuckDB requires updating
the lock and the scheduled pin together, then validating the catalog integration.

## Cutover, later

Transfer all five public document/branding keys to the web release together. Retire
the legacy publisher before that release. Explicitly route web pages ahead of the
Worker's legacy redirects, preserve `/app/*`, verify canonical URLs and actual 404s,
and rehearse selecting the previous static release for rollback. Preview releases
must never use the production asset prefixes. A new app API is reserved under
`/api/v1/*`; it is not routed into production yet.

## Development verification

`poetry run python scripts/verify.py` runs supported-Python compile checks and all
regression tests, and includes API contract and web checks when those directories
exist. API checks use the independent `api/.venv/bin/python`, overridable with
`--api-python` or `DATABUILDS_API_PYTHON`. `--legacy-only` checks the maintained
Streamlit runtime; `--python-only` checks both Python environments without the web.
`--allow-unsupported-python` explicitly permits a partial check in constrained
environments; it does not certify Python/runtime compatibility.

Discovery and implementation merge into the local `redesign/integration` branch.
Do not push that branch to `master`: the existing master workflow deploys Fly and
can run analytics. Production workflow triggers and Fly/Worker routing stay as-is.
