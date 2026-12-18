# DataBuilds web foundation

React, TypeScript and Vite, with React Router for application routing. The finite
editorial routes are rendered to HTML during the build. Page components are kept
independent of the router so the same presentation can be rendered and checked
without browser navigation. No Node server is required for the static output.

```
npm ci
npm run dev
npm run verify
```

The dev server proxies `/app/*` (including WebSocket connections) to an existing
local Streamlit server on port 8501, and `/api/*` to FastAPI on port 8000. Demos in
the isolated static preview use explicit links to the existing production app.
No existing Fly process, Worker route, storage path or model is changed.

## Component conventions

Colors, typography, radii and shell dimensions live in `src/styles/tokens.css`.
Semantic elements and focused components come first. Keep local state local, use
URL state for shareable product selections, and introduce UI/query primitives only
when a concrete interaction requires them. Reuse tokens instead of raw color values
for interface chrome. Technical illustrations may use a small task-specific palette.

`Architecture` is an accessible SVG explanation with native buttons, live explanatory
text and synchronized visual emphasis. The header supports a keyboard-operated
mobile menu. Appearance follows the system until an explicit preference is stored.
Reduced motion is respected. No external fonts, tracking scripts or generated imagery.

The foundation uses plain tokenized CSS. Tailwind/shadcn/Radix remain options for
the richer product interfaces; they are not required to reproduce this small shell.

## Preview and release

`dist/` is preview output, with `noindex` and a disallowing robots file. Route
documents are generated for Home, Work, Stack, Notes, Lab and About. Stack and Notes
have honest introductory content, without pretending the upcoming explorer or
essays already exist. `404.html` is a real not-found document; the preview host must
return it with a 404 status for unknown paths, not rewrite every request to Home.

An isolated deployment must contain only the web release and no production secrets,
legacy models or raw analytics. Never deploy this directory to the existing public
bucket during foundation review. See `../docs/PUBLISHING.md`.
