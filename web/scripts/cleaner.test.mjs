import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const require = createRequire(import.meta.url);
const { readSettings, ReferenceCleaner } = require('../.test-build/components/ReferenceCleaner.js');

const fields = { doi: null, year: '2001', first_author: 'smith', volume: null, page: null, journal: null };
const pair = {
  id: 'abc', raw_reference_a: 'Smith 2001 short', raw_reference_b: 'Smith 2001 longer',
  confidence: 91, evidence: {
    a: { ...fields, normalized: 'smith 2001 short' },
    b: { ...fields, normalized: 'smith 2001 longer' },
    group: 'ya', token_score: 90.7, adjustment: 0, structured_floor: false,
  },
};
const result = {
  operation_id: 'test',
  summary: {
    documents: 1, references: 2, canonical_documents: 1, merged_clusters: 0,
    unique_references: 2, clusters: 2, review_pairs: 1, missing_doi: 2,
    doi_groups: 0, compared_pairs: 1, ambiguous_documents: 0, final_clusters: 2, protected_cells: 0,
  },
  sources: [], pairs: [pair], mapping: [], exports: [],
};

test('Cleaner restores an analysis, undoes version and merge decisions, and discards stale downloads', async t => {
  const dom = new JSDOM('<html lang="en"><head><title>Review</title></head><body><main><h1>Cleaner</h1><div id="root"></div></main></body></html>',
    { url: 'https://preview.invalid/work/reference-cleaner', runScripts: 'outside-only' });
  const { window } = dom;
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const root = createRoot(document.querySelector('#root'));
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    calls.push(JSON.parse(init.body));
    return Response.json(path.endsWith('/analyze') ? result : {
      ...result, exports: [{filename:'summary.json', text:'{}'}],
      summary: { ...result.summary, final_clusters: 1 },
    });
  });
  const button = name => [...document.querySelectorAll('button')].find(b => b.textContent === name);
  const click = el => React.act(async () => {
    (typeof el === 'string' ? button(el) : el).click();
  });
  const change = (el, value) => React.act(async () => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new window.Event('change', { bubbles:true }));
  });
  try {
    await React.act(async () => root.render(React.createElement(ReferenceCleaner)));
    const [autoMerge, review] = document.querySelectorAll('.cleaner-panel input[type=number]');
    await change(autoMerge, '');
    await change(review, '');
    assert.equal(autoMerge.value, '');
    assert.equal(review.value, '');
    assert.equal(review.form.checkValidity(), false);
    await click('Analyze references');
    assert.equal(calls.length, 0);
    await change(autoMerge, '100');
    await change(review, '0');
    assert.equal(review.form.checkValidity(), true);
    assert.equal(review.value, '0');
    await click('Try the review sample');
    const { options } = calls[0];
    assert.deepEqual(readSettings(JSON.stringify(options)), options);
    assert.deepEqual(readSettings(JSON.stringify({settings:options, approved:['x']})), options);
    for (const invalid of [
      {review_threshold:101}, {boilerplate_tokens:['a,b']}, {verbose:'false'}, {max_candidates_per_ref:2},
      {extra:'ignored?'}, {auto_merge_threshold:5},
    ]) assert.throws(() => readSettings(JSON.stringify({...options, ...invalid})));
    const decision = document.querySelector('.citation-pair select');
    await change(decision, 'merge');
    await click(document.querySelectorAll('.citation-version input')[1]);
    await click('Prepare exports');
    assert.deepEqual(calls[1].approved, ['abc']);
    assert.deepEqual(calls[1].preferred, {abc:'a'});
    assert.ok(button('summary.json'));
    await change(document.querySelector('input[type=number]'), '99');
    assert.ok(decision.closest('[hidden]'));
    await click('Restore analyzed settings');
    assert.equal(decision.closest('[hidden]'), null);
    assert.ok(document.querySelectorAll('.citation-version input')[1].checked);
    await React.act(async () => {
      const details = document.querySelector('.citation-pair details');
      await new Promise(resolve => {
        details.addEventListener('toggle', resolve, {once: true});
        details.open = true;
      });
    });
    assert.equal(document.querySelectorAll('.citation-pair mark').length, 2);
    window.eval(axe.source);
    const checks = await window.axe.run(document, {
      runOnly: { type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
      rules: { 'color-contrast': { enabled:false } },
    });
    assert.deepEqual(Array.from(checks.violations, v => [v.id, v.nodes[0].failureSummary]), []);
    await click('Undo last change');
    assert.equal(button('summary.json'), undefined);
    assert.equal(decision.value, 'merge');
    assert.ok(document.querySelector('.citation-version input').checked);
    await click('Undo last change');
    assert.equal(decision.value, 'unsure');
    await click('Prepare exports');
    assert.deepEqual(calls[2].approved, []);
    assert.deepEqual(calls[2].preferred, {});
    await click('Web of Science sample');
    assert.equal(document.querySelector('.citation-pair'), null);
    assert.equal(button('summary.json'), undefined);
  } finally {
    await React.act(async () => root.unmount());
    window.close();
  }
});
