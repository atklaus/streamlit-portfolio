# Engineering checkpoint · December 19, 2026

The [local preview](http://127.0.0.1:4173/) is ready for product work and design review. **Production approval remains open.** The outstanding [release checks](RELEASE.md#verify-without-publishing) do not block local development. The Streamlit rollback path, production configuration and analytics remain intact. See [continuous verification](#continuous-verification-on-linux) for the subsequent CI phase.

## Source and reproducibility at `6174f90`

The clean starting checkout was `streamlit-portfolio` on `redesign/application-foundation` at `a27b4f0`. Its tracking remote `origin` points to another local checkout. The separately fetched [GitHub branch](https://github.com/atklaus/streamlit-portfolio/tree/redesign/application-foundation) at remote `github` was `bcd7980`, an ancestor with zero remote-only commits. All 14 migration commits through `1c98321` and both subsequent documentation commits were present. The original migration bundle verified against its base. Git object checks, whitespace checks and the sizes and SHA-256 hashes of all six [model and schema files](repository-inventory.json) passed.

This checkpoint adds five commits to the initial 16. The fixes and regression coverage are in `cad21ca`, `2604921` and `2be2c20`. The profiler and raw measurements are in `570ddca`. The final commit updates the handoff. That leaves the local branch 21 commits ahead and zero behind the fetched GitHub tip.

At that checkpoint the HTTPS push dry run lacked credentials and GitHub rejected the available SSH identities. The work stayed local. Preserve the original commit IDs. Before any later publication, fetch again and confirm the GitHub tip is still an ancestor. Stop on divergence. Avoid replaying the files as new commits.

## Verified locally at the engineering checkpoint

The initial rerun passed **88** tests. After the fixes and added coverage, `.venv/bin/python scripts/verify.py` passed **93** on macOS 26.5.2 arm64 with Python 3.11.18 and Node 25.9.0. Compilation, TypeScript, generated OpenAPI and client checks, Vite client and server builds and prerendering passed. The runner disables logging and telemetry.

| Suite | Passed | What the results establish |
| --- | ---: | --- |
| Legacy and Cleaner core | 28 | Existing regressions and source comparisons still pass. |
| FastAPI | 31 | Trained artifacts, fixture parity, validation, request isolation, privacy, local serialization and dbt SQL using DuckDB. |
| Web and Worker | 30 | All ten routes hydrated in light and dark mode in jsdom without React recovery or console errors. Includes controlled network failures, pending and empty forms, retry controls, accessibility rules, theme tokens, Lab and simulated origin switching. |
| Built site | 4 | Redirects, Lab fragments, direct routes, metadata, robots, sitemap, asset policies, 404s, admin exclusion and startup with both models. |

A separate temporary build with production metadata and event markers passed the same four release checks. Runtime writes were disabled. The candidate's copied application files also initialized both models and served health, Cleaner and the PDF on macOS without importing Streamlit. The review build retains preview robots and disabled event collection.

**HTTP checks against the local preloaded worker** used repository fixtures over loopback, with no credentials or live roster requests.

- All four WNBA labels, selected raw inputs and probabilities matched the [Streamlit fixtures](../../api/tests/wnba_streamlit.json) within an absolute probability tolerance of 1e-12. The paper matched the original PDF byte for byte. Predictive accuracy remains unevaluated.
- The real JPEG returned six scores and 70 tile votes. Malformed image bytes returned 422. The API suite also compared the six means to full-frame Keras inference and tested tiny, tall, wide and portrait images.
- Scopus and Web of Science uploads at 85/85 produced the same analyses and export contents as the built-in samples. Scopus yielded 5 documents, 19 references and 14 clusters. WoS yielded 4, 16 and 11. Both generated four files each. Merging both reduced 9 documents to 6 and produced five files including the checked-in document mapping. A separate 100/0 run exported one accepted review decision. A stale operation returned 422.

## Defects and decisions

1. **Repeated WNBA deserialization.** Four simultaneous first predictions produced four cache misses. [The fix](../../projects/wnba_success/service.py) serializes cache access only. The [regression](../../api/tests/test_wnba.py) observed one real joblib load and four identical predictions in each of 20 additional repetitions. Inference remains concurrent.
2. **Cold model contention.** Starting the WNBA and 70-tile requests together in three fresh lazy workers delayed a health or Cleaner request by 1.31–1.39 seconds in every trial. FastAPI's synchronous handlers already run off the event loop. The [candidate worker](../../api/site.py) now scores an offline roster example and a synthetic RGB tile before listening. No submission or network call is made. A broken model will prevent the candidate from starting. Keep the prior origin available until startup and end-to-end checks pass. The development entry point remains lazy.

## Measured runtime

[Raw results](evidence/runtime-macos-arm64.json) cover three fresh local processes per scenario. Each ran one Uvicorn worker, a concurrency limit of 24, one image slot, two TensorFlow intra-op threads, one inter-op thread and one thread each for OpenBLAS and OpenMP. No Linux container or CPU quota was available. Timings include loopback overhead. Medians below describe short trials on this host.

| Measurement | Lazy development worker | Preloaded release worker |
| --- | ---: | ---: |
| Process spawn to first successful health response | 1.218 s | 6.713 s |
| Idle resident memory after health | 113.9 MiB | 585.4 MiB |
| First WNBA request | 1,167.9 ms | 14.7 ms |
| Resident memory after first WNBA request | 185.2 MiB | 585.7 MiB |
| First one-tile request | 5,043.6 ms | 65.0 ms |
| Resident memory after first one-tile request | 581.9 MiB | 587.2 MiB |
| Resident memory one second after recovery | 723.6 MiB | 800.2 MiB |
| Highest peak across trials | 798.0 MiB | 815.9 MiB |

The lazy trial loads WNBA first. Resident memory includes imports, model state, inference buffers and allocator retention. The differences do not isolate model weights. Preloading adds about 5.5 seconds to median startup and 471.5 MiB to idle memory before traffic.

| Preloaded worker operation | Median wall time | Median worker CPU time | Median RSS after response |
| --- | ---: | ---: | ---: |
| Repeat sample prediction | 13.5 ms | 13.1 ms | 585.7 MiB |
| Repeat 150 × 150 PNG | 45.6 ms | 86.7 ms | 587.2 MiB |
| Repository photograph, 70 tiles | 4.676 s | 8.886 s | 766.3 MiB |
| 1,200 × 1,200 PNG, 100 tiles | 5.946 s | 11.702 s | 767.9 MiB |
| 4,000 × 4,000 PNG, 100 tiles | 6.312 s | 12.083 s | 790.4 MiB |

CPU time sums work across threads. The large solid PNG exercises the 16-megapixel decoded limit. Its compressed size is well below the 25 MiB upload limit.

### Concurrent use

In each preloaded trial, eight rounds of sequential probes ran before and during a second 70-tile classification. All **96** overlapping requests completed while the photograph was still in flight. The image result matched its earlier response. Each competing image received a deliberate 503 within 13.4 ms, followed by a successful image after the slot was released.

| Endpoint | Baseline ms | During classification ms | Slowest overlapping call ms |
| --- | ---: | ---: | ---: |
| Health | 1.2 | 1.2 | 4.1 |
| Home HTML | 1.7 | 1.9 | 9.7 |
| WNBA prediction | 13.9 | 14.7 | 68.9 |
| Cleaner merge | 6.7 | 7.5 | 28.7 |

The first two timing columns are medians of three per-trial medians, each based on eight requests. The final column is the maximum across 24 calls. In the separate cold contention trials only health and Cleaner calls that completed while both first model requests were pending were counted.

**Keep one worker for the isolated rehearsal.** It served unrelated work during inference and one image already used close to two CPU cores. Additional workers duplicate model memory, multiply upload slots and split process-local session and deduplication state. Short local runs cannot establish sustained throughput, performance on shared CPUs, container memory headroom or behavior under slow uploads. Measure those before accepting the proposed two shared CPUs and 2 GiB.

### Repeat the measurements

After [local setup](IMPLEMENTATION.md#local-run), install psutil only for the [profiler](../../scripts/profile_runtime.py). Each invocation starts its own loopback service on a temporary port. Each prints one JSON result. No diagnostic HTTP endpoint or permanent dependency is added.

```sh
api/.venv/bin/python -m pip install psutil==7.2.2
for trial in 1 2 3
do
  api/.venv/bin/python -m scripts.profile_runtime
  api/.venv/bin/python -m scripts.profile_runtime --cold-overlap
  api/.venv/bin/python -m scripts.profile_runtime --preload
done
```

## Hosted results

The migration and CI commits through [`2414532`](https://github.com/atklaus/streamlit-portfolio/commit/2414532d923552d81190f733b55517678e8ef08a) reached the redesign branch with their original IDs. These results apply to that revision. Subsequent local product edits and test corrections have not been verified by GitHub.

| December 19, 2026 | Observed result |
| --- | --- |
| [Redesign checks](https://github.com/atklaus/streamlit-portfolio/actions/runs/50540687413) | All 93 tests passed on Linux. Downloaded JUnit files contained 28 legacy, 31 API, 30 web and 4 release cases with zero skips. |
| [Chromium](https://github.com/atklaus/streamlit-portfolio/actions/runs/50540687403/job/155947615967) | **77 of 78 passed.** The job retained the failure trace and screenshot. All 60 review cases passed. A separate inspection verified 84 readable PNGs with the expected names and widths, 14 per theme and viewport. The workflow's final count step was skipped after the test failure. |
| [Container](https://github.com/atklaus/streamlit-portfolio/actions/runs/50540687403/job/155947615764) | The isolated amd64 image passed the ten-route, asset, isolation, real model and Cleaner checks. The image was 1,935,439,773 bytes. First health took 3.13 s with 657.6 MiB worker RSS. Peak RSS was 811.3 MiB. The four predictions took 8.9–10.8 ms each. The 70-tile photo took 575.6 ms and 1.10 worker CPU seconds. See [both Linux runs](evidence/linux-amd64.json). |

The first run at `98becd6` failed during test discovery because Node 22 required an import attribute for JSON. Explicit manifest reading fixed discovery. The next run reached all 78 cases. The Lab test timed out looking for the exact text of a label containing a select. Its accessibility snapshot identified a combobox named “Experiment”. Local commit `918b2c5` targets that exact role and name and retains the 3.11 square unit check. It also resets scrolling to the document origin before full-page captures because a fixed offscreen skip link overlapped one mobile result in the screenshot. TypeScript passed locally. **A new browser run is still required to confirm both changes.** No test was skipped or retried to change the result.

GitHub separately flagged the [existing inactive analytics file](https://github.com/atklaus/streamlit-portfolio/actions/runs/50540685960) because its trigger block is commented out. That validation failure created zero jobs. All four pre-existing workflow files were preserved. No deployment or analytics publishing ran from the verification pushes.

## Continuous verification on Linux

Two independent workflows use Ubuntu 24.04, Python 3.11 and Node 22. They run on pushes to `redesign/application-foundation` and relevant pull requests into that branch or `master`. The pull request filters cover application code, fixtures, analytics definitions, dependencies, tests and workflow files. Documentation-only pull requests skip these workflows. A newer commit cancels older runs for the same workflow and branch or pull request.

| Workflow | Jobs | Evidence from a complete run |
| --- | --- | --- |
| [Redesign checks](../../.github/workflows/redesign-checks.yml) | Application tests and legacy parity in separate environments | OpenAPI and TypeScript drift checks, type checking, preview build, ten prerendered routes and 404, 30 web, 31 API, 4 release and 28 legacy tests at this revision |
| [Redesign Linux verification](../../.github/workflows/redesign-linux.yml) | Independent Chromium and Docker jobs | Existing 18 browser tests, 60 additional screenshot cases, real model and download checks, isolated Linux amd64 image and worker measurements |

These workflows have read-only repository permissions, do not persist checkout credentials and reference no production secrets, deployment jobs or publishing workflows. The preview disables event collection, storage logging and live roster lookups. Analytics tests use local fixtures. The existing CI/CD and analytics workflow files are unchanged by this phase. No default-branch changes are required for a redesign push.

### Run and review

1. After an exact fast-forward push, open [repository Actions](https://github.com/atklaus/streamlit-portfolio/actions). Select the run for the intended commit in **each** workflow. On a pull request, check the tested merge revision. Use **Re-run failed jobs** for infrastructure failures. Investigate failed assertions before rerunning.
2. Both files declare `workflow_dispatch`. [GitHub requires a workflow on the default branch for manual dispatch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). While the files are confined to the redesign branch, use push, pull request or the rerun controls. Once registered on the default branch, choose **Run workflow** and select `redesign/application-foundation`. The equivalent commands are below. Do not merge to enable dispatch.
3. Download the artifacts from the run summary within 14 days. Inspect reports for missing or skipped cases, errors and cancellations. A failed job may leave partial evidence. Use only repository fixtures in screenshots and traces because the artifacts can include request and response data.

```sh
gh workflow run redesign-checks.yml --repo atklaus/streamlit-portfolio --ref redesign/application-foundation
gh workflow run redesign-linux.yml --repo atklaus/streamlit-portfolio --ref redesign/application-foundation
```

| Artifact | Review |
| --- | --- |
| `application-reports`, `legacy-report` | JUnit XML for web, API, built release and legacy tests. The job log also records the contract, compilation and build steps. |
| `review-screenshots` | Six folders named by theme and viewport width. Each contains 14 full-page PNGs including all ten routes, the WNBA estimate, landscape scores, Cleaner review and exports. Compare 375 × 812, 768 × 1024 and 1440 × 900 in light and dark. The Lab page covers all three experiments. The job checks that all 84 captures exist. |
| `chromium-report` | Extract the archive and use the installed Playwright CLI from `web` with `npx playwright show-report /path/to/playwright-report`. Inspect the JUnit report, error context, failure screenshots and retained traces. Use `npx playwright show-trace /path/to/trace.zip` locally. No retries are configured. |
| `container-report` | Check the build and server logs, image ID and byte size in `image.json`, `measurements.json`, Docker's final `stats.json` snapshot and exit or OOM information in `state.json`. |

The browser job uses the existing Playwright server configuration on loopback port 4173. It builds the site, installs Chromium with Linux dependencies and runs against the real combined application. The [review cases](../../web/browser/screenshots.review.ts) wait for React initialization, check overflow and browser errors, exercise real results, verify the study PDF and inspect the downloaded review summary. On a permitted host with [dependencies installed](IMPLEMENTATION.md#local-run) and port 4173 free, reproduce it from the repository root.

```sh
npm --prefix web run build
(cd web && npx playwright install --with-deps chromium)
WNBA_OFFLINE=1 LOGGING_ENABLED=false DATABUILDS_TELEMETRY=off \
  npm --prefix web run test:browser -- --config=playwright.review.config.ts
```

The Docker job builds [the candidate](../../deploy/Dockerfile) with preview settings. It runs the normal preloaded command without network access or published ports, using two CPUs and a 2 GiB memory limit. It mounts only [the probe](../../scripts/verify_container.py), the expected routes and public test fixtures read-only. The probe uses HTTP inside the container to check readiness, routes, assets, redirect and admin behavior, offline roster policy, four recorded predictions, the 70-tile photograph and the merged Cleaner exports. The job records diagnostics before removing the container. No image is pushed.

In `measurements.json`, `at_health.uptime_s` measures PID 1 start to the first observed healthy response, including polling. `rss_mib` and `peak_rss_mib` describe the worker at each sample and its lifetime high-water mark. `worker_cpu_ms` is the change in worker CPU time across a request, at the resolution of the Linux process clock. `wall_ms` includes the loopback call. These short runs help identify regressions. Sustained load, visual and assistive-technology review, external integrations and rollback still need separate acceptance.

### Dependency maintenance and local checks

The [shared setup](../../.github/actions/setup-redesign/action.yml) uses `npm ci`, the web lockfile and a separate API environment. The legacy job uses Poetry 2.0.1 and `poetry.lock`. Only dependency downloads are cached. The Linux API tests and Docker runtime share [Python constraints](../../api/requirements-linux-py311.constraints.txt). The runtime installs only the dependencies requested by its two manifests. After changing API dependencies, regenerate and review the constraints with uv 0.14.0, keeping the two comment lines.

```sh
uv pip compile --python-version 3.11 --python-platform x86_64-manylinux_2_36 \
  --only-binary :all: --no-annotate --no-header api/requirements-dev.txt
```

**Local validation of the automation.** Node 22.24.0 and Python 3.11.18 produced four JUnit reports with all 93 tests passing. Both workflow definitions passed actionlint. Embedded shell steps passed Bash syntax checks and ShellCheck. The Linux constraints resolved for 80 test and 73 runtime packages. The HTTP probe passed against a separate local preloaded worker with live rosters disabled. A synthetic Linux procfs sample checked resource parsing. These results do not establish hosted execution, real browser screenshots or Docker measurements. Product work can proceed independently.

## Environmental blockers and remaining acceptance at the engineering checkpoint

- **Browser and screenshots.** Playwright attempted all 18 Chromium cases with the real combined server already running on port 4173. Only server startup was disabled in the temporary configuration. macOS denied Chromium's Mach port registration with error 1100 before any page assertion. WebKit aborted at launch with exit 134. The managed browser approval gate also denied loopback access. **No browser case reached a page and no screenshots were captured.** Layout, overflow, keyboard order, visible focus, screen reader output, native uploads and saved downloads, browser navigation, hydration and console output remain unverified in a rendering engine. The [release checklist](RELEASE.md#verify-without-publishing) defines the required evidence.
- **Linux image.** No Docker engine, socket or compatible local runner was available. Image build, image size, container startup and resource limits are unmeasured. A binary-only resolution of both API runtime requirements for CPython 3.11 on `x86_64-manylinux_2_36` installed 73 packages into an isolated target. Their [wheel file records](evidence/linux-wheels.json) total 1,554.3 MiB unpacked. This excludes base layers and application files. No Linux code was executed.
- **External integration.** Hosted CI, live upstream rosters, isolated R2 and Iceberg ingestion, hosted Worker routing and rollback were outside this local run. No production storage or analytics writes were made. Keep these separate from local feature development.

## Optional follow-up

TensorFlow CPU (851.4 MiB), OpenCV headless (135.4 MiB) and SciPy (114.8 MiB) dominate the resolved dependency sizes. They support the existing inference paths. DuckDB and boto3 serve opt-in telemetry. Retain the HTML parser fallback until tested against representative live tables. The candidate could omit Cleaner test and demo outputs, landscape experiments and API development scripts after verifying the narrower file set. No heavy package was proven redundant. Revisit the Starlette test client deprecation and React Router future flags during normal dependency maintenance.
