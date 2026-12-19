import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { routeDocuments } from './routes.mjs';

const require = createRequire(import.meta.url);
const React = require('react');
const { render } = require('../.test-build/entry-server.js');

// Exercise the real route tree with local markup and controlled API responses.
// jsdom cannot measure layout, decode images or confirm a browser download.
async function mount(path, dark = false) {
  const dom = new JSDOM('<div id="root">' + await render(path) + '</div>', {
    url: 'https://preview.invalid' + path,
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    matchMedia: () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }),
  });
  const { hydrateRoot } = require('react-dom/client');
  const { BrowserRouter } = require('react-router-dom');
  const { App, initialRoute } = require('../.test-build/App.js');
  const target = document.getElementById('root');
  const initial = target.querySelector('h1');
  const errors = [];
  let root;
  await React.act(async () => {
    root = hydrateRoot(target, React.createElement(BrowserRouter, null, React.createElement(App, { initial: await initialRoute(path) })), {
      onRecoverableError: (e) => errors.push(e.message),
    });
  });
  assert.deepEqual(errors, [], path);
  assert.equal(target.querySelector('h1'), initial);
  assert.equal(document.documentElement.dataset.theme, dark ? 'dark' : 'light');
  const button = (name) => [...target.querySelectorAll('button')].find((b) => b.textContent === name);
  const click = (name) =>
    React.act(async () => {
      button(name).click();
    });
  return {
    target,
    button,
    click,
    async close() {
      await React.act(async () => root.unmount());
      window.close();
    },
  };
}

test('router hydrates all ten prerendered pages in both themes with no React errors', async (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const requests = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      season: 2023,
      seasons: [2023],
      colleges: ['UConn'],
      college: 'UConn',
      players: ['Breanna Stewart'],
    }),
  );
  for (const dark of [false, true])
    for (const path of Object.keys(routeDocuments)) {
      const page = await mount(path, dark);
      assert.equal(document.title, routeDocuments[path] + ' | DataBuilds');
      await page.close();
    }
  assert.deepEqual(
    requests.mock.calls.map((c) => c.arguments[0]),
    Array(2).fill('/api/v1/wnba/roster'),
  );
  assert.deepEqual(
    errors.mock.calls.map((c) => c.arguments),
    [],
  );
});

test('Cleaner handles empty input, pending work, API failure and return to the form', async (t) => {
  let finish;
  const requests = t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const page = await mount('/work/reference-cleaner');
  try {
    const { click, button, target } = page;
    await click('Upload my files');
    await click('Analyze references');
    assert.match(target.querySelector('[role=alert]').textContent, /Select at least one file/);
    assert.equal(requests.mock.callCount(), 0);
    await click('Scopus sample');
    await click('Analyze references');
    assert.ok(button('Processing…').disabled);
    assert.match(target.querySelector('[role=status]').textContent, /Processing references/);
    assert.equal(target.querySelector('[role=alert]'), null);
    await React.act(async () =>
      finish(Response.json({ detail: 'Service busy. Try again shortly.' }, { status: 503 })),
    );
    assert.match(target.querySelector('[role=alert]').textContent, /Service busy/);
    assert.equal(button('Analyze references').disabled, false);
    assert.equal(button('Prepare exports'), undefined);
    await click('Web of Science sample');
    assert.equal(target.querySelector('[role=alert]'), null);
  } finally {
    await page.close();
  }
});

test('Landscape waits for the preview, sends only bytes and recovers from a failed request', async (t) => {
  let reject;
  const requests = t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  const page = await mount('/work/landscape-intelligence', true);
  try {
    const { target, button, click } = page;
    const submit = 'Classify image';
    const input = target.querySelector('input[type=file]');
    const file = new File([readFileSync('../static/images/frisbee.jpeg')], 'private.jpg', {
      type: 'image/jpeg',
    });
    assert.ok(button(submit).disabled);
    Object.defineProperty(input, 'files', { value: [file] });
    await React.act(async () => {
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
    });
    assert.ok(button(submit).disabled);
    assert.equal(requests.mock.callCount(), 0);
    await React.act(async () => {
      target.querySelector('.scene-drop img').dispatchEvent(new window.Event('load'));
    });
    await click(submit);
    assert.ok(button(submit).disabled);
    assert.match(target.querySelector('[role=status]').textContent, /Analyzing/);
    const [url, init] = requests.mock.calls[0].arguments;
    assert.equal(url, '/api/v1/landscape/classify');
    assert.equal(init.body, file);
    assert.deepEqual(init.headers, { 'Content-Type': 'application/octet-stream' });
    await React.act(async () => reject(new Error('PRIVATE')));
    assert.match(target.querySelector('[role=alert]').textContent, /Couldn't reach the server/);
    assert.doesNotMatch(target.textContent, /PRIVATE/);
    assert.equal(button(submit).disabled, false);
    await click('Remove');
    assert.equal(target.querySelector('.scene-drop img'), null);
    assert.equal(target.querySelector('[role=alert]'), null);
    assert.ok(button(submit).disabled);
  } finally {
    await page.close();
  }
});

test('the Home diagram exposes only the selected explanation and highlights its stage', async () => {
  const page = await mount('/');
  try {
    const diagram = page.target.querySelector('.architecture');
    const check = (button, index, heading) => {
      assert.equal(diagram.querySelector('[aria-pressed=true]').textContent, button);
      assert.equal(diagram.querySelector('.architecture-drawing').dataset.stage, String(index));
      const active = diagram.querySelectorAll('.diagram-explanation [aria-hidden=false]');
      assert.equal(active.length, 1);
      assert.equal(active[0].querySelector('strong').textContent, heading);
    };
    check('Data', 0, 'It starts with the data.');
    await page.click('Context');
    check('Context', 1, 'Finding the right information.');
    await page.click('Results');
    check('Results', 2, 'Does it actually help?');
    await page.click('Data');
    check('Data', 0, 'It starts with the data.');
  } finally {
    await page.close();
  }
});

test('a zero Cleaner review score can leave a citation without a comparison pair', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    operation_id: 'test',
    sources: [],
    pairs: [],
    summary: { references: 1, documents: 1, unique_references: 1, merged_clusters: 0, review_pairs: 0 },
    mapping: [{
      raw_reference: 'One citation', canonical_reference: 'One citation',
      reason: 'manual_needed', cluster_id: 1, confidence: 0,
    }],
  }));
  const page = await mount('/work/reference-cleaner');
  try {
    await page.click('Analyze references');
    const region = page.target.querySelector('[aria-label="Original and cleaned references"]');
    assert.match(region.textContent, /No automatic match/);
    assert.doesNotMatch(region.textContent, /Possible match/);
    assert.equal(page.target.querySelector('.cleaner-pair select'), null);
  } finally {
    await page.close();
  }
});
