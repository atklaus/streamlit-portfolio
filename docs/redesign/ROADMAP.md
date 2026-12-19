# DataBuilds implementation roadmap

**Phase 2 is implemented locally.** See the [application handoff](IMPLEMENTATION.md#phase-2-applications) and [current verification](VERIFICATION.md#phase-2-verification). The [product vision](PRODUCT_VISION.md) and [editorial guide](EDITORIAL_GUIDE.md) set the direction for Adam's personal site. Future briefs can build on the existing projects and migration work.

Updated December 19, 2026 · `atklaus/streamlit-portfolio` · Branch `redesign/application-foundation` · Migration checkpoint `1c98321` · [Phase 2 preview](http://127.0.0.1:4175/)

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

## Phase 2 · Product development

The [application record](IMPLEMENTATION.md#phase-2-applications) covers the seven product areas and shared controls. Next, review the integrated browser matrix in both themes. Follow a disputed citation through export, compare two players, inspect the final tile of a mixed scene, and try all three experiments by touch. Check the event replay against its SQL, restore a Stack configuration from a link and follow the essay example to its source passages.

Use the [backlog](BACKLOG.md#evidence-and-follow-up) for work that needs new evidence. Priorities include a labeled citation corpus, a versioned WNBA outcome cohort, confirmed operational data and representative device measurements.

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
