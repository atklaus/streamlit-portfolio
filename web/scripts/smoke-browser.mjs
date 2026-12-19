// Standalone smoke probe. The only site it accepts is a loopback DataBuilds preview.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

const app = new URL(process.argv[2] || 'http://127.0.0.1:4173');
assert(app.protocol === 'http:' && app.hostname === '127.0.0.1', 'Use http://127.0.0.1:PORT');
await mkdir('.preview', { recursive: true });
const out = process.env.DATABUILDS_BROWSER_OUTPUT || await mkdtemp(resolve('.preview/smoke-'));
const log = [];
let phase;
function step(name) {
  phase = name;
  console.log(name);
  log.push(name);
}

const marker = 'DataBuilds loopback test';
const local = createServer((_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/plain' });
  response.end(marker);
});
let browser, context, tracing = false;
try {
  step('Checking Playwright');
  const { chromium } = await import('@playwright/test');
  step('Checking loopback HTTP from Node');
  local.listen(0, '127.0.0.1');
  await once(local, 'listening');
  const url = 'http://127.0.0.1:' + local.address().port;
  assert.equal(await (await fetch(url, { signal: AbortSignal.timeout(5000) })).text(), marker);
  step('Checking DataBuilds HTTP from Node at ' + app.href);
  const home = await fetch(app, { signal: AbortSignal.timeout(10000) });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /DataBuilds/);

  step('Launching Chromium');
  browser = await chromium.launch({
    chromiumSandbox: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    timeout: 30000,
  });
  step('Opening a blank page in Chromium ' + browser.version());
  context = await browser.newContext();
  await context.tracing.start({ screenshots: true, snapshots: true });
  tracing = true;
  const page = await context.newPage();
  await page.goto('about:blank');
  assert.equal(page.url(), 'about:blank');
  step('Opening the local test page');
  assert.equal((await page.goto(url)).status(), 200);
  assert.equal(await page.locator('body').innerText(), marker);
  step('Opening DataBuilds');
  assert.equal((await page.goto(app.href)).status(), 200);
  await page.getByRole('main').waitFor();
  await page.locator('html[data-theme]').waitFor({ state: 'attached' });
  step('Taking a screenshot');
  await page.screenshot({ path: resolve(out, 'smoke.png'), fullPage: true });
  await context.tracing.stop();
  tracing = false;
  step('Smoke test passed');
} catch (error) {
  process.exitCode = 1;
  let detail = 'Failure during ' + phase + '\n' + error.stack;
  if (error.code === 'ERR_MODULE_NOT_FOUND') detail += '\nRun npm ci in web/.';
  if (/Executable doesn't exist|executable doesn't exist/i.test(error.message)) {
    detail += '\nCheck PLAYWRIGHT_BROWSERS_PATH and PLAYWRIGHT_CHROMIUM_EXECUTABLE. ' +
      'In web/ run npx playwright install chromium.';
  }
  if (/MachPortRendezvousServer/.test(error.message)) {
    detail += '\nmacOS denied Chromium process registration. Run npm run verify:browser from web/ in regular Terminal.';
  }
  console.error(detail);
  log.push(detail);
  if (tracing) await context.tracing.stop({ path: resolve(out, 'smoke-trace.zip') }).catch(console.error);
} finally {
  await context?.close().catch(console.error);
  await browser?.close().catch(console.error);
  local.close();
  local.closeAllConnections();
  await writeFile(resolve(out, 'smoke.log'), log.join('\n') + '\n');
  console.log('Smoke evidence: ' + out);
}
