# Local browser verification

In a regular Mac Terminal at the portfolio repository root, run

```sh
npm --prefix web run verify:browser
```

Inside `web/`, use `npm run verify:browser`. The runner requires Node 22+, Python 3 for orchestration, a prepared [Python 3.11 API environment](../../api/README.md) and the pinned Playwright Chromium. To prepare a new checkout from the root, run

```sh
python3.11 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements-dev.txt
npm --prefix web ci
(cd web && npx playwright install chromium)
```

Use `DATABUILDS_API_PYTHON` for an alternate API interpreter. Use `PLAYWRIGHT_BROWSERS_PATH` consistently for installation and execution if you maintain a separate browser cache. Leave `PLAYWRIGHT_CHROMIUM_EXECUTABLE` unset for the locked headless shell. No system Chrome or privileged account is required.

Each run builds in a fresh temporary directory under `web/.preview/`, with event submission, telemetry and live WNBA lookups disabled. Uvicorn receives an already bound loopback socket on an OS-assigned port. The smoke probe starts a second temporary HTTP server and checks both addresses from Node before launching sandboxed Chromium. It visits a blank page, the test page and DataBuilds, then captures the home page and closes the browser. Successful smoke runs proceed to the full review suite and require 21 images for each of two themes and three widths. Temporary servers and the build are cleaned up on success and failure. Existing previews and prior reports are left in place.

For smoke only, use `npm --prefix web run verify:browser -- --smoke`. For an existing preview, use `npm --prefix web run smoke:browser -- http://127.0.0.1:4175`. The latter only closes its own test page server.

The command prints a unique evidence directory. Inspect `smoke.log` first. Browser startup failures leave that log alone because tracing starts after context creation. A successful probe produces `smoke.png`. Later smoke failures produce `smoke-trace.zip` when the context survives. The full run writes `review-screenshots/`, `playwright-report/`, `test-results/browser.xml`, failure screenshots and traces. From `web/`, open a report with `npx playwright show-report /path/to/playwright-report` or a trace with `npx playwright show-trace /path/to/trace.zip`.

## Local findings on December 19, 2026

- The starting checkpoint was `ce291fb`. macOS 26.5.2 arm64, Node 25.9.0, npm 11.12.1, API Python 3.11.18 and Playwright 1.62.0 were available. The workspace runs under Codex Seatbelt. Child processes and loopback sockets worked, while process inspection with `ps` was denied. This session offered no approved escalation mode. No permissions or browser settings were changed.
- No Playwright path or executable override was set. The default `~/Library/Caches/ms-playwright` was initially absent. By the smoke run, Playwright listed Chromium 1234, its headless shell and FFmpeg 1011 there. The signed arm64 shell at `chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell` matched the earlier `/tmp/db-browsers` copy byte for byte. The runner never selects that temporary cache automatically.
- Both existing servers on 4173 and 4175 returned HTTP 200 for home and health. Port 4173 conflicts with the original fixed-port configuration. The new command built all ten routes plus the 404 document. Python health and both Node HTTP probes passed. The isolated server on port 49616 exited after failure, with both original listeners intact.
- Chromium 151.0.7922.34 failed at startup with `mach_port_rendezvous_mac.cc:159`, `bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer.33412: Permission denied (1100)`, then SIGTRAP. macOS denied process registration before any browser navigation. No evidence implicates the app or HTTP connectivity in that failure.
- The earlier temporary cache supplied Firefox 1538 and WebKit 2336. Standalone Firefox exited by SIGABRT. WebKit logged `Abort trap: 6` and exited 134. Their matching macOS crash reports both show `_RegisterApplication` before a page opened. WebKit's signature verified. Firefox's bundle verification reported `code has no resources but signature indicates they must be present`, so Firefox integrity remains unresolved.
- The managed browser also denied origin approval for the separate preview at `http://127.0.0.1:4177`. Its HTTP probe passed independently. This was a separate access decision. A regular Terminal run remains unverified here. The local and [independent Linux workflow](../../.github/workflows/redesign-linux.yml) configurations each discovered 91 tests in nine files at this checkpoint. Discovery does not validate rendering, downloads or interaction. No current browser screenshots, fresh hosted results or deployment are claimed. Linux retains its own build, Chromium installation, server startup, report upload and capture checks.
