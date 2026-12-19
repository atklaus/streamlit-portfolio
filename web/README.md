# DataBuilds web

React, React Router, TypeScript and Vite. Use Node 22 or newer. From this directory, run `npm ci` and `npm run dev`. Vite proxies `/api` to the [local FastAPI server](../api/README.md) on port 8000. The public application has no Streamlit dependency.

For a complete preview, follow the [combined server instructions](../docs/redesign/IMPLEMENTATION.md#local-run). The static build includes ten route documents, a true 404 document, root metadata and the bounded Lab sample. A static file server by itself cannot serve the API or the legacy redirects. The combined server supplies those functions.

## Conventions

Keep the accepted tokens in `src/styles/tokens.css`, the shared layout and the existing light, dark and system appearance behavior. Reuse the form, feedback and result components. Keep state local to each tool. `src/content/routes.json` defines route metadata. The loaders in `src/Pages.tsx` select the page before hydration. Keep each split entry in `scripts/prerender.mjs` aligned with its module so Vite can preload it directly. Release checks verify all linked assets and fragment targets. Client contracts come from the FastAPI schema and `openapi-typescript`. Never hand-edit generated files.

## Checks

`npm run verify` checks contract drift and types, runs the Node tests and builds the prerendered route documents. The tests include React hydration, keyboard interactions, axe rules and contrast calculations. Real layout and file workflows require Playwright.

For a complete verification run from this directory in a regular Mac Terminal, use `npm run verify:browser`. It creates a private build on an available port and preserves each run's evidence. See [setup and diagnostics](../docs/redesign/BROWSER.md) for prerequisites, smoke-only commands and report paths.

For the lower-level commands used by CI, run

```sh
npx playwright install chromium
npm run test:browser
# Add the six theme and viewport combinations for screenshot review.
npm run test:browser -- --config=playwright.review.config.ts
```

Run after a preview build with port 4173 free. Playwright starts the combined server using `api/.venv/bin/python` relative to the repository root or the interpreter in `DATABUILDS_API_PYTHON`. The default preview disallows indexing and does not emit events. See [release and rollback](../docs/redesign/RELEASE.md) for the production build flags and approvals.
