# DataBuilds implementation roadmap

**The Phase 1 editorial and UX changes are implemented locally.** The [product vision](PRODUCT_VISION.md) and [editorial guide](EDITORIAL_GUIDE.md) set the direction for Adam's personal site. Future briefs can build on the existing projects and migration work.

Updated December 19, 2026 · `atklaus/streamlit-portfolio` · Branch `redesign/application-foundation` · Migration checkpoint `1c98321` · [Phase 1 preview](http://127.0.0.1:4174/)

## Migration baseline

The [page audit](IMPLEMENTATION.md#page-audit) and [verification record](IMPLEMENTATION.md#verification-record) document the local baseline at `1c98321`. Continue from the latest branch head. Recheck the paths affected by each change and retain the historical comparison fixtures.

| Area | Existing foundation |
| --- | --- |
| Site | Ten prerendered routes, shared navigation, typography and themes, interactive Home diagram, Projects at `/work`, About and the first Notes essay. |
| Products | Reference Cleaner with review and exports, the saved WNBA and landscape models behind typed APIs, searchable source lineage and two curated Stack profiles. |
| Lab | Game of Life, custom and seeded ellipse simulations and Happy Prime run in the browser. |
| Engineering | FastAPI and generated TypeScript contracts, bounded requests, opt-in telemetry, local DuckDB checks against dbt SQL, finite legacy redirects, SEO output and a proposed rollback path. |

The [December engineering checkpoint](VERIFICATION.md) repeated the original 88 tests and expanded coverage to 93 passing non-browser checks. It measured concurrent inference and moved model initialization before traffic in the proposed release worker. Continue local product work while the release gates are pending. [Hosted verification](VERIFICATION.md#hosted-results) exercised Chromium and the Linux release image. The browser rerun, visual acceptance, credentialed analytics integration and hosted rollback rehearsal remain open. See the [backlog](BACKLOG.md#remaining-gates) for the precise scope.

## Phase 1 · Personalization and usability

The [implementation handoff](IMPLEMENTATION.md#editorial-and-ux-refinement) records the integrated changes and verification. Home now introduces Adam. Projects keeps the four illustrations and gives each project a specific action. About and Notes use Adam's supplied background and essay. The tour distinguishes configured collection from the public dbt snapshot. Stack compares two hypothetical setups. The applications explain their results, limits and recovery steps in the context of the task.

Keep the visual identity and the existing routes. The shared introduction is shorter on application pages. The diagram reserves space across selections, the project links align across a row, and researchers can compare citations side by side on wider screens. Complete the rendered review on the new revision under F02, F04 and F06. Earlier screenshots cover the migration baseline.

## Phase 2 · Improve one user outcome at a time

For each brief, follow a visitor’s task from input to outcome. Compare the change with the existing behavior, then use the findings to improve the project explanation. The next brief determines which of these opportunities to pursue, or introduces a different one.

| Area | Candidate improvement | How to judge it |
| --- | --- | --- |
| Reference Cleaner | Evaluate how easily a researcher can trace a disputed match through the new comparison view and the exported mappings. | Follow a known ambiguous Scopus/WoS pair through merge, keep separate and undecided cases. Check the resulting records, decisions and mappings. Check conflicting decisions and simultaneous requests. |
| WNBA Elite Impact | Help readers judge the effect of incomplete career data. Keep changes to the AP award input or trained model separate from presentation work. | Compare sample and live inputs, verify missing-data disclosure and preserve parity for UI changes. Accuracy or calibration claims require a versioned cohort, labels and reproducible split under N02. |
| Landscape Image Classifier | Make mixed scenes easier to interpret and identify any remaining upload or inference bottleneck. | Test real photos and extreme dimensions. Compare full-frame coverage and class scores. Measure cold and warm latency and peak memory on the same workload before changing the runtime. |
| Platform and Stack | Make one transformation and its architecture tradeoffs easy to follow, from raw events to a daily session count. | Reconcile the count with a controlled fixture and link the SQL and tests. Distinguish reference profiles, parsed lineage and dated execution evidence. Use A01 for pipeline evidence and A02 for quality checks. |
| Home, Projects, About and Notes | Check that visitors can get from the personal introduction to the example they want. Add new Notes when there is a specific question worth exploring. | Follow that path on desktop and mobile. Check source links and remove unsupported claims or repeated copy. Use C01 and C02 for longer case studies. |
| Lab and shared interactions | Refine controls, feedback and recovery where actual use reveals friction. Carry a shared fix to other affected tools. | Exercise invalid input, reset, repeat runs, keyboard navigation and narrow layouts. Compare deterministic experiments with the existing fixtures. |

The identifiers refer to [evidence and follow-up](BACKLOG.md#evidence-and-follow-up). Preserve the shared design, typed contracts and privacy boundaries across all phases.

## Working process for each implementation phase

1. Read the relevant handoff, backlog items, implementation and tests. Run the current workflow before editing.
2. Identify functional gaps, technical risks and UX friction. Distinguish observed problems from hypotheses.
3. Define the user outcome, scope, behavior to preserve, comparison baseline and acceptance checks.
4. Implement the focused improvement using existing components and services. Proceed autonomously through verification within the agreed scope.
5. Test the actual workflow and edge cases. Use representative inputs, real artifacts and contract checks where relevant. Exercise loading, empty, error, retry and success states.
6. Review the rendered desktop and mobile experience in both themes. Use the existing 375, 768 and 1440 pixel matrix, keyboard navigation, visible focus, zoom and relevant assistive technology. Record any unverified checks explicitly.
7. Conduct a separate critical review of the diff and running behavior. Try to disprove the improvement, find regressions and challenge unsupported claims or unnecessary complexity.
8. Resolve findings and rerun the affected checks. Record unresolved limitations and their effect on use or release.
9. Update the [implementation record](IMPLEMENTATION.md) with the change, evidence and limits. Maintain open opportunities and acceptance criteria in the [backlog](BACKLOG.md). Update this roadmap as milestones change. Make focused commits.
10. Leave the [combined local application](IMPLEMENTATION.md#local-run) running and verify the affected route and API before handoff.

## Release decisions remain separate

1. **Local verification.** Complete the browser and accessibility review, CI, Linux container tests, resource measurements and telemetry recovery checks. Keep one worker and one machine until shared deduplication and session recovery are proven.
2. **Isolated rehearsal after authorization.** Use a private origin, controlled inputs and an isolated catalog. Verify uploads, session reconciliation, redirects, cache behavior, all five root assets together and both prior-image and Streamlit rollback.
3. **Production decision.** Review the exact image, Worker configuration, deployment triggers and evidence using the [release plan](RELEASE.md). Keep the legacy application available throughout the rollback window.

Explicit approval is required before deploying to production, changing production infrastructure, merging into the default branch or removing the legacy rollback path. Completing a phase grants none of those approvals.
