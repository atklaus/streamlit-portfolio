# Proposed DataBuilds release and rollback

The release candidate lives on `redesign/application-foundation`. The review preview is local. No Fly app, Worker variable, route, bucket, schedule or production secret has changed. A future cutover requires explicit production approval. The existing push to `master` can deploy the legacy Fly app and run analytics. Review those triggers before any merge.

The [December engineering checkpoint](VERIFICATION.md) records 93 passing non-browser checks and local resource measurements. The [Linux CI results](VERIFICATION.md#hosted-results) include image startup and inference measurements. Require a clean browser rerun, visual acceptance, sustained container tests, isolated telemetry and hosted rollback before cutover. Local product work can continue independently.

## Release unit and ownership

Build one Linux amd64 image from [deploy/Dockerfile](../../deploy/Dockerfile) at a recorded commit. It includes the prerendered React site, FastAPI, the two trained artifacts and Cleaner fixtures. Node runs only during the build. The Python process has no Streamlit pages, administrative routes, dbt project or catalog credentials. Use a distinct Fly application for each approved release origin. Record the image digest, Fly release, machine count, Worker version, variables and prior origin together.

| Surface | Candidate behavior | Rollback behavior |
| --- | --- | --- |
| Apex pages, `/assets/*`, API | The Worker's optional HTTPS `REACT_ORIGIN` selects a complete release. API requests drop query strings. Requests forwarded to the new origin omit cookies, authorization and referrers. | Restore the previous origin. For the first cutover remove the variable and restore the prior Worker version and variables. |
| Root HTML, sitemap, robots, OG image and favicon | Transfer these five together by selecting the origin. Freeze legacy SEO publication before the switch. Keep old root objects intact. | Original public bucket keys are still available. |
| Legacy URLs | Known public slugs at root and under `/app/` redirect with 308 to the [audited routes](IMPLEMENTATION.md#page-audit). Queries precede Lab fragments. Unknown paths and admin pages return 404. | Existing `APP_ORIGIN` and Streamlit health, upload and WebSocket paths continue under the old configuration. |
| `public.databuilds.dev` and analytics | Existing public R2 bindings and dbt/GX documentation paths remain with their owners. Keep telemetry separate from the public bucket. | No data movement or schema reversal. |

Keep [publishing ownership](../PUBLISHING.md) in force until approval. A candidate image serves its own root assets. Do not upload the bundle to existing analytics or SEO prefixes.

## Verify without publishing

The [candidate Dockerfile](../../deploy/Dockerfile) runs `api.site:warmed_site --factory`. The worker loads both trained models with offline inputs before accepting requests. A failed initialization blocks startup. Keep the prior origin serving while the replacement starts. The first health response took a median 6.713 seconds on macOS. Verify the proposed 60-second startup grace period on the target machine. A healthy process alone cannot confirm model parity.

Use the [local setup](IMPLEMENTATION.md#local-run) and a clean checkout. Run the browser suite on a host with Chromium permission and port 4173 free. The verifier starts the combined server with lazy loading. Also smoke-test the preloaded worker before release.

Check keyboard navigation, visible focus, zoom, result tables, file selection, downloads, screen reader announcements and reduced motion at 375, 768 and 1440 CSS pixels in both themes. Check direct addresses, in-app links, hydration, horizontal overflow, browser errors and empty, loading, error, retry and success states. Use the actual sample prediction and paper, the repository JPEG and both Cleaner file formats including manual review. Confirm the downloaded files match the results. Capture screenshots of Home, Work, Platform, Stack, WNBA, Landscape, Cleaner review and exports, all three Lab experiments, Notes and About. The Phase 2 matrix requires 21 captures per theme and width, including the trace, architecture comparison, model results, last tile, review decisions, exports, all Lab tabs and the open Notes example. Record viewport, theme, revision and browser with each capture. Use public fixtures only. Review the results with the owner.

```sh
(cd web && npx playwright install chromium)
poetry run python scripts/verify.py --browser
# Include the full screenshot matrix for a release review.
npm --prefix web run test:browser -- --config=playwright.review.config.ts
DATABUILDS_RELEASE=production DATABUILDS_EVENTS=enabled npm --prefix web run build
DATABUILDS_RELEASE=production DATABUILDS_EVENTS=enabled api/.venv/bin/python -m pytest -q api/release_checks.py
npm --prefix web run build
docker build --platform linux/amd64 -f deploy/Dockerfile -t databuilds:review .
docker image inspect --format '{{.Id}} {{.Size}}' databuilds:review
docker run --detach --rm --name databuilds-review --platform linux/amd64 \
  --cpus 2 --memory 2048m --publish 127.0.0.1:8080:8080 \
  --env DATABUILDS_TELEMETRY=off --env LOGGING_ENABLED=false --env WNBA_OFFLINE=1 databuilds:review
docker stats --no-stream databuilds-review
```

Record the image ID and size in bytes. Measure from container start to the first successful `GET /api/v1/health`. Sample container CPU and memory through startup, idle, concurrent inference and recovery. Record the peak from the container memory controller where available. Compare with the [local workload](VERIFICATION.md#measured-runtime). Repeat cold starts and sustained mixed requests. Stop the local rehearsal with `docker stop databuilds-review` after collecting results.

The production-mode local build only tests output. The last web build restores preview defaults. Test the review container over loopback, including both models after a cold start. Health is liveness only. Measure CPU, memory, latency and rejection rates with concurrent requests before accepting the proposed two shared CPUs and 2 GiB of memory. Exercise dropped requests and slow uploads. Verify an oversized body is rejected before processing and `WNBA_OFFLINE=1` still permits sample predictions. Exercise upstream roster failure and recovery separately using a controlled adapter fixture.

## Stage separately

1. After authorization, use the reviewed image digest and [deploy/fly.toml](../../deploy/fly.toml) with a new, explicitly named app. Keep the production root Dockerfile, `fly.toml`, bindings and route table out of the preview. Use an access-controlled host, preview build, disabled telemetry, no production credentials and no custom production domain. Confirm preview robots disallow indexing. Prevent direct public use of the future origin outside the intended edge controls.
2. Run one machine with one Uvicorn worker. Confirm `/api/v1/health`, all ten canonical HTML documents, working hashed CSS/JS, favicon, OG image, sitemap, `/book-draws.u16`, PDF download and true 404s. Check redirect queries, anchors, both hostnames if routed, API no-store, document revalidation and immutable hashed assets. Prove upload forwarding through the edge with a non-sensitive file. Exercise a real image, all WNBA samples and both file types in Cleaner. Test actual legacy upload and WebSocket rollback on the isolated route.
3. Rehearse telemetry only in a separate test environment with an isolated bucket and catalog. Set `DATABUILDS_RELEASE=production` and `DATABUILDS_EVENTS=enabled` at build time for an event-enabled image. Keep it behind access control. Set `DATABUILDS_TELEMETRY=r2`, `LOGGING_ENABLED=true` and `APP_VERSION` at runtime. Supply `R2_BUCKET`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and optional `R2_REGION` through environment configuration and secret management. Limit access to the intended telemetry storage. Never put secrets in Vite, Docker arguments or logs.
4. Inspect synthetic JSONL.gz events and Parquet sessions under the existing date partitions. Check retry and rapid double-submit behavior, WNBA fields, empty upload fields and absence of filenames, file bytes, query strings and free text. Run the existing ingest and dbt tests against the test catalog. Compare daily session counts and unique submissions. Check failures surface through sanitized operational logging. Keep body capture and request access logs off at the edge and app. Set rate limits for public ingress. Verify that admin analytics cannot be reached through the public origin.
5. Keep the image, Worker and prior assets available through the rollback window. Rehearse switching the Worker to a previous release and all the way back to Streamlit. Save the checks and timings for independent approval. Resolve the single-process session recovery limitation in [BACKLOG.md](BACKLOG.md) before scaling.

## Production after approval only

Build the reviewed commit with `--build-arg DATABUILDS_RELEASE=production` and, when telemetry has been approved and validated, `--build-arg DATABUILDS_EVENTS=enabled`. Record the resulting digest and test that exact image privately. Confirm deployment settings explicitly override the telemetry-off default when collecting events. Confirm admin features remain disabled in the legacy public app. Freeze legacy SEO writes and record the five previous object versions, deployed Worker configuration and `APP_ORIGIN`.

Bring the new origin up independently. Warm it using non-sensitive fixtures with event collection disabled. Only after all checks pass should the approved Worker version select its origin. Revalidate HTML, redirects, sitemap, robots, icons and OG assets at the edge. Leave content-hashed assets immutable. Verify the same public paths, model responses, downloads, error rates and telemetry counts after the switch. Keep schedules unchanged.

## Rollback

Roll back for broken navigation or uploads, model drift, abnormal latency or memory pressure, duplicate events or any exposure of private data. If necessary immediately disable recording with `DATABUILDS_TELEMETRY=off` and restrict the affected origin. Restore the recorded previous Worker version and configuration, including the old origin selection. For the first rollback, ensure `REACT_ORIGIN` is absent and `APP_ORIGIN` is unchanged. Revalidate cached HTML, redirect and metadata responses. Browsers may remember permanent redirects, so test previously visited URLs as well as a fresh profile.

Check the previous site, root assets, `/app/`, `/app/_stcore/health`, WebSocket negotiation, a small upload, the old models and public documentation. Verify the old writer and session totals before resuming normal operation. Preserve existing event and analytics objects. Record the failing version and incident window. Investigate privately and require fresh approval for another switch.
