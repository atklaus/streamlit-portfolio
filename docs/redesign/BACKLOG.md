# DataBuilds implementation backlog

Updated December 19, 2026. [Implementation evidence](IMPLEMENTATION.md) supersedes the historical discovery status. Local completion describes this branch only. The [product vision](PRODUCT_VISION.md) and [roadmap](ROADMAP.md) guide Phase 2. Track specific issues and acceptance criteria here as each brief is selected.

## Remaining gates

The [engineering checkpoint](VERIFICATION.md) separates local evidence from release acceptance. These gates apply to publication and cutover. Continue local product work independently.

| ID | Priority | Status | Acceptance |
| --- | --- | --- | --- |
| F02, F04, F06 | P0 | Phase 2 needs rendered review | Run 91 Playwright cases and review [126 captures](RELEASE.md#verify-without-publishing) at 375, 768 and 1440 pixels in both themes. Check zoom, keyboard order, visible focus, screen reader output, reduced motion, touch drawing, tile selection and downloads. Older CI results predate this work. |
| F05 | P1 | Earlier image verified on GitHub | Repeat the two CPU and 2 GiB Linux image probe. Measure sustained concurrency, slow uploads and recovery. Exercise a separate access-controlled review origin after authorization. Use no production credentials or routes. |
| D03, T02 | P0 | Local formats and SQL pass | Use an isolated R2 bucket and Iceberg catalog to test actual ingestion, bounded writer throughput, failure handling, rollover and session reconciliation. Check retry IDs and the visitor identity change. Keep one worker and one machine until shared deduplication and session recovery have been proven. |
| R02 | Release gate | Local routing and SEO pass | Verify the origin selection through a real isolated Worker. Check cold/warm model responses, memory and timeout limits, cache behavior, five root assets together, old URLs, 404s and independence of public documentation. Validate direct-origin and ingress controls. |
| R03 | Release gate | [Plan written](RELEASE.md) | Rehearse prior-image and legacy-origin rollback, including health, WebSocket and upload paths. Review existing default-branch deployment triggers. Require explicit production approval. |
| T01 | P2 | Public runtime separated | Keep historical pages, baseline, comparison inputs and legacy deployment for rollback. Remove dormant code only after verified cutover and the rollback window. |

## Evidence and follow-up

| ID | Priority | Acceptance |
| --- | --- | --- |
| CI | P2 | Decide separately how to archive the dormant analytics workflow. Its commented trigger causes a GitHub validation failure without executing any job. Keep production analytics inactive during redesign verification. |
| B04 | P1 | Label a representative set of disputed Scopus and WoS pairs. Measure missed candidates and false merges before changing thresholds or crossing DOI blocks. |
| S04 | P2 | Recheck dated licenses and pricing links as terms change. Test specific versions together before turning any hypothetical profile into a deployment guide. |
| N02 | P2 | Obtain a versioned outcome dataset, cohort definition and reproducible validation split before reporting accuracy, discrimination or calibration. Evaluate any correction to the live AP field casing as a separate model behavior change. |
| A01 | P1 | Confirm the actual raw-to-transform-to-publication path, schedule owners and consumers before reporting pipeline health. Keep current schedules unchanged. |
| A02 | P2 | Review dbt test coverage and the placeholder Great Expectations checkpoint. Only publish quality results from actual runs. |
| C01, C02 | P2 | Keep essay and case-study claims traceable. Add material when it explains a real decision or supplies evidence. |
| Design | Owner review | Review the selected task on desktop and mobile in both themes. Record specific friction and owner feedback before revising the accepted visual identity. |

## Locally implemented

The [Phase 2 handoff](IMPLEMENTATION.md#phase-2-applications) covers the new workflows. The table below records the migration baseline. The [Phase 1 handoff](IMPLEMENTATION.md#editorial-and-ux-refinement) records the site-wide rewrite and the integrated local checks. Use the [editorial guide](EDITORIAL_GUIDE.md) for new work.

| IDs | Result |
| --- | --- |
| D01, D02, D04, R01 | Supported Python regression suite, recorded discovery, CI baseline, locked DuckDB and separate site publishing ownership. |
| F01–F04 | Installed lockfiles, reusable shell and theme, ten rendered pages, generated OpenAPI and TypeScript types, unified verification and a real combined HTTP preview. Browser acceptance remains above. |
| S01–S03 | Local and small hosted Stack profiles, links, keyboard controls, shareable selections and operating tradeoffs. |
| P01–P02 | Reviewed dbt source snapshot, selected column documentation, dependency explorer and explicit provenance. |
| B01–B03 | Request-local matching, both file formats and modes, advanced controls, manual review, deduplication, exports, concurrency and fixture comparisons. |
| N01 | One shared cold model load, shipped WNBA pipeline, sample and live roster paths, 99-column live parity check, feature explanations and explicit missing values. |
| L01 | Full-frame inference with the shipped SavedModel, measured CPU batches, bounded images and class score comparison. |
| X01 | Life presets and configuration, original text-driven ellipse simulation with a finite sample, numeric simulation and Happy Prime sequence. |
| T02, R02 | Opt-in event writer, privacy and duplicate checks, six dbt SQL models on local DuckDB, SEO output, finite redirects, admin exclusion and simulated Worker rollback. |
