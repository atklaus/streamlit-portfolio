import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const { components, neighbors, parts, definitions, grains, checks } = require('../.test-build/content/platform.js');
const { lineage } = require('../.test-build/content/lineage.generated.js');
const trace = require('../.test-build/content/platformTrace.generated.json');

test('the implementation map has valid, reversible edges and no circular paths', () => {
  const visit = (part, ancestors = []) => {
    assert(!ancestors.includes(part), part + ' depends on itself');
    for (const {part: parent, verb} of neighbors(part).upstream) {
      assert(components[parent]);
      assert(verb);
      assert(neighbors(parent).downstream.some(edge => edge.part === part && edge.verb === verb));
      visit(parent, [...ancestors, part]);
    }
  };
  for (const part of parts) visit(part);
  assert.deepEqual(neighbors('recorder').downstream.map(edge => edge.part), ['events', 'sessions']);
  assert.deepEqual(neighbors('iceberg').upstream.map(edge => edge.part), ['parquet', 'workflow']);
});

test('all parsed nodes have a grain and documented local types at the same dbt revision', () => {
  assert.equal(lineage.sourceDigest, trace.sourceDigest);
  for (const { id, group, columns } of lineage.nodes) {
    const key = id.split('.').at(-1);
    assert(grains[key]);
    if (group !== 'source') assert(trace.excerpts[key]);
    const types = trace.types[key];
    if (columns.length) assert.deepEqual(Object.keys(types), columns);
    for (const name of Object.keys(types)) {
      assert(definitions[name], name);
      assert(types[name]);
    }
  }
  for (const [model, targets] of Object.entries(trace.inputs)) {
    for (const [target, input] of Object.entries(targets)) {
      assert(trace.types[model][target]);
      assert(trace.types[input.model][input.column]);
      assert(lineage.edges.some(edge => edge.from.endsWith('.' + input.model) && edge.to.endsWith('.' + model)));
    }
  }
  assert.equal(Object.keys(checks).length, 3);
  assert.deepEqual(lineage.edges
    .filter(({to}) => to.endsWith('.fct_sessions_daily'))
    .map(({from}) => from.split('.').at(-1)).sort(), ['stg_website_events', 'stg_website_sessions']);
  assert.deepEqual(lineage.edges
    .filter(({to}) => to.endsWith('.telemetry_submission_daily'))
    .map(({from}) => from.split('.').at(-1)), ['telemetry_submissions']);
});

test('the trace reconciles both scenarios, opens real catalog nodes and never calls the API', async t => {
  const dom = new JSDOM('<main></main>', { url: 'https://example.invalid/work/platform' });
  const {window} = dom;
  Object.assign(globalThis, {
    window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true,
  });
  const network = t.mock.method(globalThis, 'fetch', async () => { throw Error('Unexpected network request'); });
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { Platform } = require('../.test-build/components/PlatformExplorer.js');
  const main = document.querySelector('main');
  const root = createRoot(main);
  await React.act(async () => root.render(React.createElement(Platform)));
  const click = async selector => React.act(async () => main.querySelector(selector).click());
  const results = () => Array.from(main.querySelectorAll('.platform-diff > div:last-child dd'), dd => dd.textContent);
  await click('.platform-steps li:nth-child(4) button');
  assert.deepEqual(results(), ['A', '1']);
  await click('.platform-scenario button:last-child');
  assert.deepEqual(results(), ['A · B', '2']);
  await click('.platform-progress .button-primary');
  assert.deepEqual(results(), ['2026-01-08', 'wnba_success', '2', '1']);
  const focused = [];
  main.addEventListener('focusin', event => {
    if (event.target.tagName === 'H3') focused.push(event.target.textContent);
  });
  await click('.platform-trace-body button');
  assert.equal(document.activeElement.textContent, 'telemetry_submission_daily');
  main.querySelector('.lineage-links button').focus();
  await click('.lineage-links button');
  assert.equal(document.activeElement.textContent, 'telemetry_submissions');
  await click('.platform-progress .button-primary');
  assert.deepEqual(results(), ['2026-01-08', '1', 'session_snapshots']);
  await click('.platform-toggle input');
  assert.deepEqual(results(), ['2026-01-08', '1', 'events']);
  await click('.platform-progress .button-primary');
  assert.deepEqual(results(), ['-1', '0']);
  await click('.platform-toggle input');
  assert.deepEqual(results(), ['0', '0']);
  await click('.platform-related button');
  assert.equal(document.activeElement.textContent, 'FastAPI');
  assert.deepEqual(focused, ['telemetry_submission_daily', 'telemetry_submissions', 'FastAPI']);
  assert.equal(network.mock.calls.length, 0);
  await React.act(async () => root.unmount());
  window.close();
});
