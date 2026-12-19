# Engineering checkpoint · December 19, 2026

The [local preview](http://127.0.0.1:4173/) is ready for product work and design review. **Production approval remains open.** The outstanding [release checks](RELEASE.md#verify-without-publishing) do not block local development. The Streamlit rollback path, production configuration, analytics and remote branches are unchanged.

## Source and reproducibility

The clean starting checkout was `streamlit-portfolio` on `redesign/application-foundation` at `a27b4f0`. Its tracking remote `origin` points to another local checkout. The separately fetched [GitHub branch](https://github.com/atklaus/streamlit-portfolio/tree/redesign/application-foundation) at remote `github` was `bcd7980`, an ancestor with zero remote-only commits. All 14 migration commits through `1c98321` and both subsequent documentation commits were present. The original migration bundle verified against its base. Git object checks, whitespace checks and the sizes and SHA-256 hashes of all six [model and schema files](repository-inventory.json) passed.

This checkpoint adds five commits to the initial 16. The fixes and regression coverage are in `cad21ca`, `2604921` and `2be2c20`. The profiler and raw measurements are in `570ddca`. The final commit updates the handoff. That leaves the local branch 21 commits ahead and zero behind the fetched GitHub tip.

The HTTPS push dry run lacked credentials and GitHub rejected the available SSH identities. Publication remains local by owner direction. Preserve the original commit IDs. Before any later publication, fetch again and confirm the GitHub tip is still an ancestor. Stop on divergence. Avoid replaying the files as new commits.

## Verified locally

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

## Environmental blockers and remaining acceptance

- **Browser and screenshots.** Playwright attempted all 18 Chromium cases with the real combined server already running on port 4173. Only server startup was disabled in the temporary configuration. macOS denied Chromium's Mach port registration with error 1100 before any page assertion. WebKit aborted at launch with exit 134. The managed browser approval gate also denied loopback access. **No browser case reached a page and no screenshots were captured.** Layout, overflow, keyboard order, visible focus, screen reader output, native uploads and saved downloads, browser navigation, hydration and console output remain unverified in a rendering engine. The [release checklist](RELEASE.md#verify-without-publishing) defines the required evidence.
- **Linux image.** No Docker engine, socket or compatible local runner was available. Image build, image size, container startup and resource limits are unmeasured. A binary-only resolution of both API runtime requirements for CPython 3.11 on `x86_64-manylinux_2_36` installed 73 packages into an isolated target. Their [wheel file records](evidence/linux-wheels.json) total 1,554.3 MiB unpacked. This excludes base layers and application files. No Linux code was executed.
- **External integration.** Hosted CI, live upstream rosters, isolated R2 and Iceberg ingestion, hosted Worker routing and rollback were outside this local run. No production storage or analytics writes were made. Keep these separate from local feature development.

## Optional follow-up

TensorFlow CPU (851.4 MiB), OpenCV headless (135.4 MiB) and SciPy (114.8 MiB) dominate the resolved dependency sizes. They support the existing inference paths. DuckDB and boto3 serve opt-in telemetry. Retain the HTML parser fallback until tested against representative live tables. The candidate could omit Cleaner test and demo outputs, landscape experiments and API development scripts after verifying the narrower file set. No heavy package was proven redundant. Revisit the Starlette test client deprecation and React Router future flags during normal dependency maintenance.
