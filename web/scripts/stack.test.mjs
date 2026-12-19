import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url);
const { options, profiles, profileIds, steps } = require('../.test-build/content/stack.js');
const {
  configure, initialNeeds, editChoice, impact, missingDependency, parseStackSelection, questions, recommend,
  selectionFor, selectionQuery,
} = require('../.test-build/content/stackPlanner.js');

test('every architecture references reachable components and every valid combination survives a shared link', () => {
  const used = new Set();
  for (const profile of profileIds) {
    const choices = profiles[profile].choices;
    const required = ['ingest', 'storage', 'transform', 'serve', 'operate'];
    assert.ok(required.every(id => choices[id]?.length > 0));
    let plans = [{}];
    for (const [layer, values] of Object.entries(choices)) {
      assert.ok(steps.includes(layer));
      assert.equal(values.length, new Set(values).size);
      plans = plans.flatMap(plan => values.map(value => ({ ...plan, [layer]: value })));
    }
    const reached = new Set();
    for (const plan of plans) {
      const selected = selectionFor(profile, 'storage', plan, 'hosted');
      for (const choice of Object.values(selected.plan)) {
        assert.ok(Object.hasOwn(options, choice));
        assert.equal(missingDependency(choice, selected.plan), undefined);
        used.add(choice);
        reached.add(choice);
      }
      assert.deepEqual(parseStackSelection(selectionQuery(selected)), selected);
    }
    assert.deepEqual(reached, new Set(Object.values(choices).flat()));
  }
  assert.deepEqual(used, new Set(Object.keys(options)));
  for (const option of Object.values(options)) {
    if (option.source) assert.equal(new URL(option.source[1]).protocol, 'https:');
    for (const tool of option.tools) {
      assert.ok(tool.name && tool.license);
      assert.equal(new URL(tool.url).protocol, 'https:');
    }
  }
});

test('storage changes repair the dependent step, preserve unrelated edits and reject unsupported links', () => {
  const start = selectionFor('hosted', 'storage', { serve: 'endpoint' });
  assert.match(impact(start, 'tables')[0], /PostgreSQL views/);
  const edited = editChoice(start, 'tables');
  assert.equal(edited.plan.transform, 'views');
  assert.equal(edited.plan.serve, 'endpoint');
  assert.equal(editChoice(edited, 'bucket').plan.transform, 'dbt');
  assert.equal(configure('hosted', { storage: 'tables', transform: 'sql' }).transform, 'views');
  assert.equal(configure('local', { storage: 'lake', transform: 'cluster' }).transform, 'sql');
  const invalid = parseStackSelection('?profile=__proto__&layer=toString&storage=tables&compare=unknown&private=secret');
  assert.deepEqual(invalid, selectionFor('local'));
  assert.equal(parseStackSelection('?profile=local&layer=context').layer, 'context');
  assert.equal(selectionQuery(invalid), '?profile=local&layer=transform');
});

test('guide starts small, reserves CDC for short deadlines and separates search from generation', () => {
  const suggest = changes => recommend({ ...initialNeeds, ...changes }).selection;
  const small = suggest({});
  assert.equal(small.profile, 'local');
  assert.equal(small.plan.transform, 'sql');
  assert.equal(small.plan.inference, 'skip');
  assert.equal(suggest({ task: 'cdc', freshness: 'batch' }).profile, 'local');
  assert.equal(suggest({ task: 'cdc', freshness: 'live' }).profile, 'streaming');
  assert.equal(suggest({ task: 'snapshots' }).plan.transform, 'scan');
  assert.equal(suggest({ task: 'docs' }).plan.context, 'keyword');
  assert.equal(suggest({ ai: 'search' }).plan.inference, 'skip');
  assert.equal(suggest({ ai: 'generation' }).plan.inference, 'localModel');
  assert.equal(suggest({ people: 'several', host: 'hosted', budget: 'service', size: 'exceeds', ai: 'generation' }).profile, 'enterprise');
  assert.equal(suggest({ people: 'several', host: 'hosted', budget: 'service' }).profile, 'hosted');
  assert.ok(recommend({ ...initialNeeds, freshness: 'live' }).cautions.length);
  let inputs = [{}];
  for (const [field, [, answers]] of Object.entries(questions)) {
    inputs = inputs.flatMap(needs => Object.keys(answers).map(value => ({ ...needs, [field]: value })));
  }
  const recommended = new Set();
  for (const input of inputs) {
    const { selection, reasons } = recommend(input);
    assert.ok(reasons.length);
    assert.ok(selection.plan[selection.layer]);
    assert.deepEqual(selection.plan, configure(selection.profile, selection.plan));
    if (input.size === 'fits') assert.notEqual(selection.plan.transform, 'cluster');
    if (input.ai !== 'generation') assert.ok([undefined, 'skip'].includes(selection.plan.inference));
    recommended.add(selection.profile);
  }
  assert.deepEqual(recommended, new Set(profileIds));
});

test('edit, compare, reset and apply a recommendation without sending a request', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://preview.invalid/stack/?profile=hosted&layer=storage&name=secret' });
  const { window } = dom;
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { StackExplorer } = require('../.test-build/components/StackExplorer.js');
  const root = createRoot(document.querySelector('#root'));
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw Error('Unexpected network access'); });
  const find = selector => document.querySelector(selector);
  const select = (selector, value) => React.act(async () => {
    find(selector).value = value;
    find(selector).dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  const click = selector => React.act(async () => find(selector).click());
  try {
    await React.act(async () => root.render(React.createElement(StackExplorer)));
    assert.match(find('#stack-inspector').textContent, /Cloudflare R2/);
    await click('input[value=tables]');
    assert.match(find('.stack-map').textContent, /PostgreSQL views/);
    assert.doesNotMatch(window.location.href, /secret/);
    await click('.stack-guide summary');
    await click('.stack-guide button');
    assert.match(window.location.search, /profile=local/);
    await React.act(async () => [...document.querySelectorAll('.stack-switch button')]
      .find(button => button.textContent === 'Small hosted service').click());
    assert.match(find('.stack-map').textContent, /PostgreSQL views/);
    await select('.stack-compare select', 'hosted');
    assert.match(find('.stack-compare table').textContent, /DuckDB with dbt/);
    await click('.stack-toolbar button');
    assert.match(find('#stack-inspector').textContent, /DuckDB/);
    assert.equal(find('.stack-compare table'), null);
    await click('.stack-guide summary');
    await select('.stack-questions select', 'docs');
    await click('.stack-guide button');
    assert.equal(find('#stack-layer-heading').textContent, 'Find information');
    assert.equal(find('.stack-guide').open, false);
    window.matchMedia = () => ({ matches: true });
    let titleAtFocus;
    find('#stack-layer-heading').addEventListener('focus', event => {
      titleAtFocus = event.target.textContent;
    });
    await click('.stack-node[aria-pressed=false]');
    assert.equal(titleAtFocus, find('#stack-layer-heading').textContent);
    assert.notEqual(titleAtFocus, 'Find information');
    assert.equal(fetch.mock.callCount(), 0);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
  }
});
