# DataBuilds.dev product vision

DataBuilds is first and foremost Adam Klaus's personal website, an evolving collection of projects, experiments and writing. A visitor should meet a data engineer from Chicago who enjoys figuring out how things work and sharing what he learns. Some projects solve a practical problem. Others are there because an idea sounded interesting to try.

Keep the site technically sophisticated, visually polished, approachable and personal. Professional credibility comes from the quality of the work, the clarity of the explanations and the honesty of the evaluation. A reader should be able to try a project, follow a decision back to its evidence and understand its limits.

“Better data. Better intelligence.” is an underlying engineering philosophy and the title of Adam's first Note. Let the essay and the work explain it. Open with “Hi, I'm Adam.” and use the [editorial guide](EDITORIAL_GUIDE.md) for future introductions, articles and interface copy.

## Two reasons to visit

- **Use the software.** Help someone recognize the right tool, understand the required inputs, try it safely and leave with a useful result. Let them recover from invalid input, missing data or a failed request without losing their place.
- **Inspect the engineering.** Let a reader follow a result back to its inputs and implementation. Show the constraint, an alternative considered and the evidence behind the decision. Link directly to relevant code, tests and documentation.

Keep the brand link to Home. **Projects** at `/work` leads to the applications and the tour of the site. **Stack** compares ways Adam would put a platform together. **Notes** is his blog. **Lab** is for smaller experiments. **About** introduces Adam, his background and interests, and ways to get in touch.

## Let the project determine the experience

Start with a short overview of the problem. Give each project the layout and depth its task needs. Put the interactive application first when someone is ready to use it. Choose the architecture, data, methodology, evaluation and engineering details that answer real questions. Put limitations that affect interpretation beside the result. A small experiment may need only controls, a brief explanation and an observable outcome.

| Visitor question | Useful evidence |
| --- | --- |
| Can I trust this reference merge? | The two records, what matched, how to resolve ambiguity and the effect on the export. |
| What does this WNBA estimate mean? | The career outcome, the distinction between roster season and career statistics, missing inputs and limits of validation. |
| How did the classifier choose this scene? | How tiles cover the photo, how the mean class scores determine the label and why individual tiles may vote for different scenes. |
| Where did this daily session count come from? | The inputs, transformation and checks, with a clear distinction between source definitions and observed runs. |

## Preserve the visual identity

Keep the understated editorial character of the [shared shell](../../web/src/components/Layout.tsx), [theme tokens](../../web/src/styles/tokens.css) and [typography and layout](../../web/src/styles/site.css). Retain warm neutrals, charcoal dark mode, restrained forest-green accents and system, light and dark preferences.

- Use typography, alignment and generous spacing to establish hierarchy. Keep related controls and results close together. Let tables and inspectors be dense where comparison matters.
- Make the same tasks usable on a phone, on a desktop and by keyboard. Preserve visible focus, accessible names, contrast and reduced motion.
- Keep copy brief and specific. Avoid marketing language, generic SaaS layouts, excessive cards, decorative badges, gradients, oversized headings and unnecessary animation.

## Engineering principles

- Build interfaces with React, TypeScript and Vite. Reuse shared components. Keep small, self-contained calculations in the browser where appropriate.
- Define typed FastAPI contracts with Pydantic and generate TypeScript types from OpenAPI. Keep Python application logic and machine learning separate from HTTP handling and presentation.
- Use SQL and DuckDB for analytical transformations where appropriate and dbt for maintainable models and tests. Preserve R2, Iceberg and existing analytics contracts. Keep administrative analytics private and sensitive uploads out of telemetry.
- Favor simple, maintainable architecture, open-source tools and inexpensive operation. Add infrastructure when a measured constraint justifies the cost, maintenance and additional failure modes.
- Prefer deterministic processing when it solves the problem. Introduce AI only when representative comparisons with a practical baseline show a meaningful gain for the user. Consider errors, latency, cost and privacy in that judgment.

## Evidence standards

Never invent evaluation metrics, operational data or capabilities. Identify the artifact, inputs, comparison method, environment and limitations behind a claim. Matching an earlier prediction establishes parity. Predictive accuracy needs labeled evaluation data. A timing describes the workload measured. A dbt test definition documents the check. A dated execution records its outcome.

Label samples, proposals, measured results and unknowns clearly. When evidence is missing, explain the consequence and record the open question in the [backlog](BACKLOG.md).

Update this document when the product direction changes. Keep sequencing and the working process in the [roadmap](ROADMAP.md), and record verified behavior in the [implementation handoff](IMPLEMENTATION.md).
