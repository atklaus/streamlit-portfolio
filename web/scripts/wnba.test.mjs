import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const require = createRequire(import.meta.url);
const examples = ['v1', 'supplement_v1'].flatMap(suffix => {
  const { colleges, version } = JSON.parse(
    readFileSync('../projects/wnba_success/fixtures/college_careers_' + suffix + '.json', 'utf8'),
  );
  return Object.entries(colleges).flatMap(([college, team]) =>
    Object.entries(team.players).map(([player, { end_year, reference, features: stats }]) =>
      ({ college, player, stats, end_year, reference, version })),
  );
});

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
      colleges: [...new Set(examples.map(e => e.college))], college: 'UConn', season: 2016,
      seasons: [...new Set(examples.map(e => e.end_year))],
      players: examples.filter(e => e.college === 'UConn').map(e => e.player), examples,
    });
    calls.push(query);
    if (calls.length === 2) return Response.json({ detail: 'Retry this comparison.' }, { status: 503 });
    const stats = { ...examples.find(e => e.player === query.player).stats };
    if (calls.length > 1) delete stats.pg_tov;
    // Synthetic changes isolate UI selection, formatting and reset.
    return Response.json({
      stats, label: null, probability: null, status: 'retired_ncaa_target',
      observed: 2, required: 2, intercept: -3, model_version: 'legacy-ce291fb',
      features: [
        { name: 'tot_drb', raw: stats.tot_drb, used: stats.tot_drb, contribution: -.1 },
        { name: 'award_count', raw: stats.award_count, used: stats.award_count, contribution: .2 },
      ],
      scenarios: [
        { rebounds: 0, changes: [0, .5, 1, 1.5] },
        { rebounds: 200, changes: [.1, .6, 1.1, 1.6] },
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
    await React.act(async () => byText('Explore college stats').click());
    const [compare, rebounds] = document.querySelectorAll('.wnba-result select');
    const option = [...compare.options].find(o => o.text.includes('Aliyah Boston')).value;
    await select(compare, option);
    assert.match(document.querySelector('[role=alert]').textContent, /Retry/);
    assert.equal(document.querySelector('.wnba-rows'), null);
    await select(compare, option);
    assert.equal(document.querySelector('[role=alert]'), null);
    assert.ok(calls[0].tracking);
    assert.deepEqual(calls.map(c => [c.player, c.season]), [
      ['Breanna Stewart', 2016], ['Aliyah Boston', 2023], ['Aliyah Boston', 2023],
    ]);
    assert.match(document.querySelector('.wnba-form a').href, /uconnhuskies/);
    assert.match(document.querySelector('.wnba-version').textContent, /legacy-ce291fb/);
    assert.ok(calls.slice(1).every(call => !('tracking' in call)));
    const rows = [...document.querySelectorAll('.wnba-row')];
    const row = label => rows.find(el => el.querySelector('dt').textContent === label);
    const values = label => [...row(label).querySelectorAll('dd')].map(dd => dd.textContent);
    assert.deepEqual(values('Points per game'), ['17.6', '14.1']);
    assert.deepEqual(values('Assist rate'), ['17.1%', '12.1%']);
    assert.deepEqual(values('Two-point shooting'), ['58%', '57.6%']);
    assert.deepEqual(values('Turnovers per game'), ['1.7', 'Missing']);
    assert.equal(row('Model estimate'), undefined);
    assert.equal(row('Points per game').querySelector('i').style.width, '100%');
    await select(rebounds, '200');
    await React.act(async () => byText('2').click());
    assert.match(document.querySelector('output').textContent, /\+1.100 change in log odds2 extra award entries · 200 extra rebounds/);
    assert.equal(document.querySelector('h2').textContent, '2 of 2 inputs available');
    await React.act(async () => byText('Reset scenario').click());
    assert.equal(rebounds.value, '0');
    assert.match(document.querySelector('output').textContent, /0.000 change in log odds/);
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
