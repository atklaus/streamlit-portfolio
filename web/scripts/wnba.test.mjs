import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const require = createRequire(import.meta.url);
const samples = JSON.parse(readFileSync('../projects/wnba_success/fixtures/offline_catalog.json', 'utf8'));
const examples = Object.entries(samples.colleges).flatMap(([college, team]) =>
  Object.entries(team.players).map(([player, { features: stats }]) => ({ college, player, stats }))
);

test('comparison preserves the original, exposes missing values and retries without tracking', async t => {
  const dom = new JSDOM(
    '<html lang="en"><head><title>WNBA</title><meta name="databuilds-events" content="enabled"></head><body><main></main></body></html>',
    { url: 'https://preview.invalid/work/wnba-elite-impact', runScripts: 'outside-only' },
  );
  const { window } = dom;
  Object.assign(globalThis, {
    window, document: window.document, localStorage: window.localStorage,
    sessionStorage: window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true,
  });
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { Wnba } = require('../.test-build/components/Wnba.js');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const query = JSON.parse(init.body);
    if (path.endsWith('/roster')) return Response.json({
      colleges: Object.keys(samples.colleges), college: 'UConn', season: 2023, seasons: [2023],
      players: Object.keys(samples.colleges.UConn.players), examples,
    });
    calls.push(query);
    if (calls.length === 2) return Response.json({ detail: 'Retry this comparison.' }, { status: 503 });
    const stats = { ...examples.find(e => e.player === query.player).stats };
    if (calls.length > 1) delete stats.pg_tov;
    // Synthetic scores isolate UI selection, formatting and reset. Python tests
    // separately check the batched results against the fitted estimator.
    return Response.json({
      stats, label: 0, probability: calls.length === 1 ? .02 : null, intercept: -3,
      features: [
        { name: 'tot_drb', raw: null, used: 428, contribution: -.1 },
        { name: 'award_count', raw: null, used: 3, contribution: .2 },
      ],
      scenarios: [
        { rebounds: 428, probabilities: [.001, .002, .003, .02] },
        { rebounds: 600, probabilities: [.01, .02, .03, .04] },
      ],
    });
  });
  const root = createRoot(document.querySelector('main'));
  const byText = name => [...document.querySelectorAll('button')].find(b => b.textContent === name);
  const select = (field, value) => React.act(async () => {
    field.value = value;
    field.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  try {
    await React.act(async () => root.render(React.createElement(Wnba)));
    await React.act(async () => byText('Estimate elite impact').click());
    const [compare, rebounds] = document.querySelectorAll('.wnba-result select');
    const option = [...compare.options].find(o => o.text.includes('Aaliyah')).value;
    await select(compare, option);
    assert.match(document.querySelector('[role=alert]').textContent, /Retry/);
    assert.equal(document.querySelector('.wnba-rows'), null);
    await select(compare, option);
    assert.equal(document.querySelector('[role=alert]'), null);
    assert.ok(calls[0].tracking);
    assert.ok(calls.slice(1).every(call => !('tracking' in call)));
    const rows = [...document.querySelectorAll('.wnba-row')];
    const row = label => rows.find(el => el.querySelector('dt').textContent === label);
    const values = label => [...row(label).querySelectorAll('dd')].map(dd => dd.textContent);
    assert.deepEqual(values('Points per game'), ['19.8', '14.8']);
    assert.deepEqual(values('Assist rate'), ['18.7%', '8.2%']);
    assert.deepEqual(values('Two-point shooting'), ['56%', '58%']);
    assert.deepEqual(values('Turnovers per game'), ['2.4', 'Missing']);
    assert.deepEqual(values('Model estimate'), ['2%', 'Missing']);
    assert.equal(row('Points per game').querySelector('i').style.width, '100%');
    await select(rebounds, '600');
    await React.act(async () => byText('2').click());
    assert.match(document.querySelector('output').textContent, /3% with 2 awards\+1.00/);
    assert.equal(document.querySelector('h2').textContent, '2% estimated chance');
    await React.act(async () => byText('Reset scenario').click());
    assert.equal(rebounds.value, '428');
    assert.match(document.querySelector('output').textContent, /Original estimate/);
    assert.equal(calls.length, 3);
    document.querySelector('details').open = true;
    window.eval(axe.source);
    const checks = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    assert.deepEqual(Array.from(checks.violations, v => [v.id, v.nodes[0].failureSummary]), []);
  } finally {
    await React.act(async () => root.unmount());
    window.close();
  }
});
