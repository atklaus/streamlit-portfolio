# Engineering checkpoint · December 19, 2026

The [integrated local preview](http://127.0.0.1:4176/) is ready for product review. **Production approval remains open.** The outstanding [release checks](RELEASE.md#verify-without-publishing) do not block local development. The Streamlit rollback path, production configuration and analytics remain intact. See [continuous verification](#continuous-verification-on-linux) for the subsequent CI phase.

The separate [career preview](http://127.0.0.1:4177/work/wnba-elite-impact) passed the offline HTTP probe. Managed browser origin approval was denied. The [browser runner](BROWSER.md) verified loopback traffic before macOS denied Chromium startup. The [research decision](../wnba-review.md) links the independent training evidence. Hosted results below apply only to their recorded revisions.

## Phase 2 verification

**Integrated Chromium and Docker review at `cde1aa3`.** [Linux verification](https://github.com/atklaus/streamlit-portfolio/actions/runs/50548717769) passed 91/91 cases. The 126 PNGs decoded at all expected widths. In particular, the 375 px captures show the corrected Life cell edges in both themes and Stewart’s sourced 2016 career with an explicit statement that a WNBA forecast is unavailable. The isolated worker passed the six career checks, 70-tile photo (685.8 ms) and five-file export. First healthy at 3.15 s and 652.7 MiB RSS, peak 806.0 MiB.

**Concurrency fix after the hosted check.** The [application job](https://github.com/atklaus/streamlit-portfolio/actions/runs/50548717768/job/155972683063) passed all 52 web tests and 49/50 API checks. A simultaneous offline career request received HTTP 503. The release step did not run. All 32 legacy checks passed separately. Occupying both roster slots reproduced the busy response locally. The two-slot limit now applies only to live lookups. A new regression holds both slots and verifies live backpressure, offline roster access and Stewart’s full profile. After the change all 51 API and five release checks passed locally. Twenty repetitions of four concurrent cold requests returned identical results with one model load per group. This brings the non-browser suite to 140 tests. The evidence folder for each verified revision contains the hosted results in `CHECKPOINT.md`.

**Integrated follow-up at `053265e`** · The additional WNBA and browser changes passed 139 local checks (32 legacy and Cleaner, 50 API, 52 web and Worker, 5 built release). The review configuration lists 91 Playwright cases. The [matching preview](http://127.0.0.1:4176/) served ten routes, all six NCAA profiles, real 70-tile inference and the nine-to-six Cleaner export. Stewart’s 2016 profile has all 20 selected statistics. The API returns `retired_ncaa_target` with null probability and label. Historical fixture replay remains covered separately. No fitted model or schema changed. The earlier worker on 4175 had the previous API at review time.

The [branch checks](https://github.com/atklaus/streamlit-portfolio/actions/workflows/redesign-checks.yml?query=branch%3Aredesign%2Fapplication-foundation) and [Linux verification](https://github.com/atklaus/streamlit-portfolio/actions/workflows/redesign-linux.yml?query=branch%3Aredesign%2Fapplication-foundation) identify hosted results by pushed commit. Each downloaded evidence folder uses the short revision in `DataBuilds-CI/Phase-2-<revision>/`. Open `index.html` there for the original images, JUnit files, digest manifest and measurements.

**[Hosted checkpoint at `ce291fb`](#hosted-phase-2-checkpoint-at-ce291fb)** · 130 regression checks, 91 Playwright cases, 126 reviewed screenshots and the isolated Docker probe passed. See the [rendered review](#rendered-review-and-corrections) and [model investigation](WNBA_INVESTIGATION.md).

**Local implementation · December 19, 2026 · `b149866` → `7e1fd6a`** on `redesign/application-foundation`. See the [application handoff](IMPLEMENTATION.md#phase-2-applications), [local preview](http://127.0.0.1:4175/) and [raw measurements](evidence/phase2-macos-arm64.json). Earlier results below belong to their stated revisions.

The clean baseline passed 96 checks. After independent review and fixes, `.venv/bin/python scripts/verify.py` passed **130** on macOS arm64 with Python 3.11.18 and Node 25.9.0. The totals were 28 legacy and Cleaner core, 45 FastAPI, 52 web and Worker, and five built release checks. Python compilation, TypeScript, generated contract drift checks, Vite client and server builds, ten prerenders and the 404 passed. A separate local production-mode build with event markers passed all five release checks with writes disabled. The final build restores preview robots and event collection off. All six recorded model and schema sizes and SHA-256 checksums matched. No application dependencies were added. The existing profiler used a temporary copy of psutil.

The independent reviewer reproduced all four WNBA probabilities from the intercept and contributions, checked coverage, means and votes on both credited images and counted 486 hits in the 2,500-point book example. I addressed all six findings. Repeated document IDs now get row suffixes and both references in a reviewed merge carry its reason. Blank scores stay invalid. A memoized mapping avoids rendering 1,500 rows on every decision. The Stack guide saves the previous setup. Skipping to main content preserves the current Lab experiment. Follow-up checks cover these workflows.

The final offline preloaded HTTP probe used public fixtures. It checked all routes and linked assets, redirects, denied admin paths, offline roster behavior, the paper, four baseline predictions to 1e-12, the 70-tile photograph and the nine-to-six combined Cleaner export. In a separate request, a verbose 450-pair analysis took 106 ms and the export with a merge and a keep took 178 ms. All four ZIP entries matched their individual files. The response bodies were 686,118 and 1,600,897 bytes.

### Local performance

| Workload | Baseline | Phase 2 |
| --- | ---: | ---: |
| Initial JavaScript, gzip kB | 83.06 all pages | 62.64 Home, 65.41–75.01 for individual apps |
| Shared CSS, gzip kB | 6.63 | 12.34 |
| Preloaded worker startup | 7.51 s | 6.52 s |
| Idle / peak RSS | 581.8 / 811.2 MiB | 581.9 / 811.5 MiB |
| Homepage HTTP median, eight requests | 1.5 ms | 1.5 ms |
| Sample prediction median, eight requests | 12.4 ms | 16.5 ms including the scenario grid |
| 70-tile photo / 16 MP input | 4.08 / 5.20 s | 4.19 / 5.16 s |
| Cleaner analysis / export, five-run medians | 70.6 / 91.4 ms | 76.8 / 107.7 ms |
| Life step at 100 × 100 / 50,000 ellipse samples / large prime | 0.954 / 2.487 / 0.097 ms | 1.087 / 2.892 / 0.069 ms |

The [runtime profiler](../../scripts/profile_runtime.py) used `--preload` once at each endpoint, two TensorFlow compute threads, one inter-op thread and one worker. During classification the final median health response was 1.1 ms. A simultaneous second upload returned 503 in 1.3 ms. Startup, inference and memory vary between processes. These are local observations without container limits. JavaScript sizes sum entry scripts and module preloads with each asset compressed separately. HTML and images are separate. The two sample JPEGs add 522 kB on Landscape only. An HTTP response does not measure time to first paint.

The [Cleaner benchmark](../../scripts/benchmark_cleaner.py) uses the same generated 1,000-document, 5,000-reference input on both revisions, including 300 exact DOI groups and 450 reviews. It excludes HTTP and archive packing. Building evidence in the original scoring pass eliminated a second parse. With that response and 1,500 mappings mounted in jsdom, alternating the first decision 21 times after warm-up dropped from a median 29.5 ms at `013dbe4` to 1.2 ms after memoization. The [Lab benchmark](../../web/scripts/benchmark-lab.mjs) reports 51-run CPU medians after the web tests compile the algorithms. Neither benchmark measures browser paint.

### Hosted Phase 2 checkpoint at `ce291fb`

On December 19, 2026 the clean `redesign/application-foundation` checkout at [ce291fb](https://github.com/atklaus/streamlit-portfolio/commit/ce291fb7ca7d8c8540780b618c3648e96219ae4b) contained 31 commits beyond GitHub’s `2414532` with zero remote-only commits. The separate `origin` points to a local repository. A normal push advanced the GitHub branch to the existing commit. The default branch stayed at `484d4be`. No deployment ran.

The standalone `DataBuilds-Phase2-ce291fb.bundle` in the parent workspace contains the branch, HEAD and all 353 reachable commits. SHA-256 is `b3227f45c53965d882b2a71b9dd441738246a8eb34a784a0d27f4e86e8d574f1`. A fresh clone recovered all 347 tracked files and the identical commit and tree with a clean worktree, no alternates and a successful strict full object check. To restore from the workspace containing the bundle and checksum, use a new destination.

```sh
shasum -a 256 -c DataBuilds-Phase2-ce291fb.bundle.sha256
git clone --branch redesign/application-foundation DataBuilds-Phase2-ce291fb.bundle restored-phase2
git -C restored-phase2 fsck --full --strict
git -C restored-phase2 rev-parse HEAD
```

| Evidence at `ce291fb` | Result |
| --- | --- |
| [Redesign checks](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546560654) | **130/130** passed. Legacy and Cleaner 28, API 45, web and Worker 52, built release 5. |
| [Chromium](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546560669/job/155965949799) | **91/91** passed. The JUnit files for both workflows contain zero failures, errors or skips. Playwright exercised the real server, browser interactions and downloads. |
| [Review captures](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546560669/artifacts/17333192183) | **126/126** decoded. Each light and dark folder at 375, 768 and 1440 px has the exact 21 expected full-page views. Each capture has the expected pixel width. |
| [Docker on Linux amd64](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546560669/job/155965949545) | Image 1,936,912,594 bytes. Network disabled, two CPUs and 2 GiB. First successful health check at 3.06 s of worker uptime and 653.6 MiB RSS. Peak worker RSS 807.0 MiB, final 804.4 MiB, 4.39 CPU seconds total. Container running without an OOM kill. |
| [Offline application probe](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546560669/artifacts/17332922949) | Ten routes, linked assets, redirects, blocked admin and live requests and the paper passed. Four WNBA fixture results matched within 1e-12 in 15.4–17.9 ms each. Real TensorFlow inference on 70 tiles took 650.1 ms wall time and 1,230 ms worker CPU. Cleaner combined nine documents into six and exported five files. Analysis took 6.6 ms and export 7.0 ms. |

I checked the run revision and GitHub SHA-256 digest for each of the five downloaded ZIPs, tested archive integrity and inspected the extracted XML and container measurements. The local evidence is under `DataBuilds-CI/Phase-2-ce291fb/` beside the repository. The RSS values are process measurements during a short probe. The separate Docker memory snapshot uses different accounting. The [dormant analytics workflow](https://github.com/atklaus/streamlit-portfolio/actions/runs/50546559456) still fails validation before any job starts. Both redesign workflows succeeded.

### Rendered review and corrections

I reviewed the six sets of full-page captures, then inspected dense areas at native resolution. The navigation, article filters, Stack comparison, Platform trace, final image tile, Cleaner review and export, player comparison and Lab controls fit the captured widths. I found no horizontal page overflow or clipping that required a layout change. Two accessibility issues warranted a [focused fix](https://github.com/atklaus/streamlit-portfolio/commit/53573dc).

- At 375 px the gaps between editable Life cells were hard to see. The contrast against empty cells was 1.18 in light mode and 1.10 in dark mode. The new grid colors yield 3.20 and 3.68 respectively.
- Stack and Platform could focus a heading before its new text appeared. For example, the Stack heading still read “Find information” at the instant focus moved to “Collect data”. The regression assertions failed before the change. The corrected handlers commit the selected detail before moving focus.

The restored `ce291fb` code with just these fixes passed all 130 non-browser checks locally. The [Stewart investigation](WNBA_INVESTIGATION.md) explains why reproducing a score does not validate its meaning. The label at this checkpoint is NCAA career Win Shares. The later WNBA changes retire the professional forecast. Keep the historical replay distinct from current user-facing behavior.

### Remaining verification

Local browser startup remains restricted on this Mac. The hosted runs cover Chromium. Real-device touch, zoom and assistive-technology review, sustained concurrency, live upstream sources, isolated R2 and Iceberg integration, release routing and rollback remain separate acceptance work. **City Notes can proceed independently.** Production remains untouched.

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
| `review-screenshots` | The Phase 2 job expects 126 PNGs. Each of six folders includes ten initial routes and eleven further states. Inspect the trace, Stack comparison, WNBA estimate and comparison, landscape scores and final tile, Cleaner review and exports, both additional Lab tabs and Notes passages. Compare 375 × 812, 768 × 1024 and 1440 × 900 in light and dark. |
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
