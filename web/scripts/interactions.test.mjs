import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';
import { routeDocuments } from './routes.mjs';

const require = createRequire(import.meta.url);
const { render } = require('../.test-build/entry-server.js');

test('public pages have accessible controls, names, landmarks and labels in server HTML', async () => {
  const dom = new JSDOM(
    '<!doctype html><html lang="en"><head><title>DataBuilds</title></head><body></body></html>',
    { runScripts: 'outside-only' },
  );
  const { window } = dom;
  window.eval(axe.source);
  const failures = [];
  for (const path of Object.keys(routeDocuments)) {
    window.document.body.innerHTML = await render(path);
    // jsdom has no layout engine. Contrast is tested separately against actual tokens.
    const checks = await window.axe.run(window.document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    for (const v of checks.violations)
      failures.push([path, v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
  }
  dom.window.close();
  assert.deepEqual(failures, []);
});

test('hydrate React, change theme, navigate Life by keyboard and run local experiments without a browser', async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html lang="en"><body><div id="root">' + await render('/lab') + '</div></body></html>',
    { url: 'https://preview.invalid/lab' },
  );
  const { window } = dom;
  const target = window.document.querySelector('#root');
  const media = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    matchMedia: media,
    IS_REACT_ACT_ENVIRONMENT: true,
    FormData: window.FormData,
  });
  const React = require('react');
  const { hydrateRoot } = require('react-dom/client');
  const { Layout } = require('../.test-build/components/Layout.js');
  const { pages } = require('../.test-build/Pages.js');
  const recovered = [];
  let root;
  const click = (el) =>
    React.act(async () => {
      el.click();
    });
  const button = (text) => Array.from(target.querySelectorAll('button')).find((b) => b.textContent === text);
  const network = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('Unexpected network access');
  });
  await React.act(async () => {
    root = hydrateRoot(
      target,
      React.createElement(Layout, { pathname: '/lab' }, React.createElement(await pages['/lab']())),
      { onRecoverableError: (e) => recovered.push(e.message) },
    );
  });
  assert.deepEqual(recovered, []);
  assert.equal(document.documentElement.dataset.theme, 'dark');
  await click(target.querySelector('input[value=light]'));
  assert.equal(document.documentElement.dataset.theme, 'light');
  assert.equal(localStorage.getItem('databuilds-theme'), 'light');
  await click(target.querySelector('.menu-button'));
  assert.equal(target.querySelector('.menu-button').getAttribute('aria-expanded'), 'true');
  await React.act(async () =>
    target
      .querySelector('.menu-button')
      .dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  );
  assert.equal(target.querySelector('.menu-button').getAttribute('aria-expanded'), 'false');
  await click(button('Step'));
  assert.match(target.textContent, /Generation 1/);
  await click(button('Clear'));
  const cell = target.querySelector('.life-grid button');
  await click(cell);
  assert.equal(cell.getAttribute('aria-pressed'), 'true');
  await React.act(async () =>
    cell.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
  );
  assert.equal(document.activeElement, cell.nextElementSibling);
  await React.act(async () => {
    window.location.hash = '#ellipses';
    window.dispatchEvent(new window.HashChangeEvent('hashchange'));
  });
  assert.equal(target.querySelector('#ellipses').closest('[hidden]'), null);
  target.querySelector('[name=offset]').value = '8';
  await click(button('Run simulation'));
  assert.match(target.querySelector('#ellipses .lab-result').textContent, /^0.00 /);
  assert.equal(network.mock.calls.length, 0);
  await React.act(async () => root.unmount());
  dom.window.close();
});

test('event identity survives navigation and never includes forms or query strings', async (t) => {
  const dom = new JSDOM('<meta name="databuilds-events" content="enabled">', {
    url: 'https://preview.invalid/work?secret=PRIVATE',
  });
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
  });
  const { submission, view } = require('../.test-build/api/telemetry.js');
  const bodies = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/api/v1/events');
    bodies.push(JSON.parse(init.body));
  });
  localStorage.setItem('databuilds-visitor', 'PRIVATE');
  sessionStorage.setItem('databuilds-session', 'PRIVATE');
  sessionStorage.setItem('databuilds-session-at', String(Date.now()));
  view('/work');
  view('/work');
  view('/work/reference-cleaner');
  submission('bibliometrix_reference_cleaner');
  assert.deepEqual(bodies.map(body => body.page), ['work', 'bibliometrix_reference_cleaner', 'bibliometrix_reference_cleaner']);
  assert.equal(new Set(bodies.map((body) => body.session_id)).size, 1);
  assert.equal(new Set(bodies.map((body) => body.action_id)).size, 3);
  assert.doesNotMatch(JSON.stringify(bodies), /PRIVATE|fields|file|content/);
  sessionStorage.setItem('databuilds-session-at', String(Date.now() - 1800001));
  view('/lab');
  assert.notEqual(bodies[3].session_id, bodies[0].session_id);
  assert.equal(bodies[3].visitor_id, bodies[0].visitor_id);
  view('/work/landscape-intelligence');
  view('/work/wnba-elite-impact');
  view('/work/platform');
  for (const hash of ['life', 'ellipses', 'happy-prime']) {
    window.location.hash = hash;
    view('/lab');
  }
  assert.deepEqual(bodies.slice(3).map(body => body.page), [
    'lab', 'landscape_img', 'wnba_success', 'data_platform', 'game_of_life', 'ellipses', 'happy_prime',
  ]);
  dom.window.close();
});

import { readFileSync } from 'node:fs';

test('text, button and muted contrast against all five surfaces in both themes', () => {
  function luminance(hex) {
    const [r, g, b] = hex
      .match(/[0-9a-f]{2}/gi)
      .map((channel) => parseInt(channel, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  const themes = tokens.split('}').filter((block) => block.includes('--color-text'));
  assert.equal(themes.length, 2);
  for (const theme of themes) {
    const values = Object.fromEntries(
      [...theme.matchAll(/--color-([a-z-]+):\s*(#[\da-f]{6})/g)].map(([, k, v]) => [k, luminance(v)]),
    );
    const [light, dark] = [values.grid, values.surface].sort((x, y) => y - x);
    assert.ok((light + 0.05) / (dark + 0.05) >= 3, 'Life cell boundaries');
    for (const text of ['text', 'muted', 'accent'])
      for (const surface of ['surface', 'background', 'subtle', 'accent-soft', 'diagram']) {
        const [a, b] = [values[text], values[surface]].sort((x, y) => y - x);
        assert.ok((a + 0.05) / (b + 0.05) >= 4.5, text + ' on ' + surface);
      }
  }
});

test('WNBA refuses a stale prediction, clears old profiles and recovers from source failure', async (t) => {
  const path = '/work/wnba-elite-impact';
  const dom = new JSDOM('<div id="root">' + await render(path) + '</div>', {
    url: 'https://preview.invalid' + path,
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const React = require('react');
  const { hydrateRoot } = require('react-dom/client');
  const { Layout } = require('../.test-build/components/Layout.js');
  const { pages } = require('../.test-build/Pages.js');
  const [sample] = JSON.parse(readFileSync('../api/tests/wnba_streamlit.json', 'utf8'));
  let outdated = true;
  const examples = [{ player: sample.player, end_year: 2016 }, { player: 'Paige Bueckers', end_year: 2025 }]
    .map(profile => ({ ...profile, college: 'UConn', stats: {}, version: 'test', reference: 'https://example.invalid' }));
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const query = JSON.parse(init.body);
    if (query.source === 'live') return Response.json({ detail: 'Roster unavailable.' }, { status: 502 });
    if (path.endsWith('roster'))
      return Response.json({
        season: 2016,
        seasons: [2016, 2025],
        examples,
        college: 'UConn',
        colleges: ['UConn'],
        players: [sample.player, 'Paige Bueckers'],
      });
    assert.deepEqual(query, { source: 'sample', season: 2016, college: 'UConn', player: sample.player });
    if (outdated) return Response.json({ label: sample.label, probability: sample.probability, features: [] });
    return Response.json({
      status: 'retired_ncaa_target', model_version: 'legacy-ce291fb', label: null, probability: null,
      features: [], observed: 20, required: 20, scenarios: [], stats: {}, intercept: 0,
    });
  });
  const target = document.querySelector('#root');
  const click = (text) =>
    React.act(async () => {
      [...target.querySelectorAll('button')].find((b) => b.textContent === text).click();
    });
  let root;
  await React.act(async () => {
    root = hydrateRoot(
      target,
      React.createElement(Layout, { pathname: path }, React.createElement(await pages[path]())),
    );
  });
  await click('Explore college stats');
  assert.match(target.querySelector('[role=alert]').textContent, /Career review unavailable/);
  assert.doesNotMatch(target.textContent, /1.61%|estimated chance|below that cutoff/);
  assert.equal(target.querySelector('.wnba-result'), null);
  outdated = false;
  await click('Explore college stats');
  assert.match(target.textContent, /20 of 20 inputs available/);
  assert.match(target.textContent, /WNBA prediction unavailable/);
  const player = target.querySelectorAll('.wnba-form select')[1];
  await React.act(async () => {
    player.selectedIndex = 1;
    player.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.equal(target.querySelector('.wnba-result'), null);
  assert.match(target.querySelector('.wnba-form').textContent, /Through 2025/);
  await click('Live lookup');
  assert.ok(target.querySelector('[role=alert]'));
  await click('Career profiles');
  assert.equal(target.querySelector('[role=alert]'), null);
  await React.act(async () => root.unmount());
  dom.window.close();
});
