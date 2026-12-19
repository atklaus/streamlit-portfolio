import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url);
const React = require('react');
const { renderToString } = require('react-dom/server');
const { Notes } = require('../.test-build/components/NotesPage.js');

test('the essay has a stable link, a readable prerender and no invented publication date', () => {
  const html = JSDOM.fragment(renderToString(React.createElement(Notes)));
  const article = html.querySelector('article');
  assert.equal(article.id, 'better-data-better-intelligence');
  assert.equal(article.querySelector('h2 a').getAttribute('href'), '/notes#' + article.id);
  assert.equal(article.querySelector('h2').textContent, 'Better data. Better intelligence.');
  assert.equal(article.querySelector('time'), null);
  assert.equal(article.querySelectorAll('h3').length, 3);
  assert.deepEqual([...article.querySelectorAll('footer a')].map(a => a.getAttribute('href')), ['/work/platform', '/stack']);
  assert.ok(article.querySelector(article.querySelector('.note-byline a').getAttribute('href')));
  assert.match(article.querySelector('pre').textContent, /COUNT\(DISTINCT project_id\)/);
  assert.match(article.querySelector('[role=status]').textContent, /2 projects in 3 documents/);
});

test('the query, distinct counts and source passages change together for all filter combinations', async t => {
  const { window } = new JSDOM('<main></main>', { url: 'https://preview.invalid/notes' });
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = require('react-dom/client');
  const root = createRoot(document.querySelector('main'));
  const network = t.mock.method(globalThis, 'fetch', async () => { throw Error('Unexpected network access'); });
  try {
    await React.act(async () => root.render(React.createElement(Notes)));
    const [city, year] = document.querySelectorAll('select');
    for (const [place, completed, summary, ids] of [
      ['Milwaukee', '2024', '0 projects in 0 documents', []],
      ['Chicago', '2024', '1 project in 1 document', ['P03']],
      ['Milwaukee', '2025', '1 project in 1 document', ['P04']],
      ['Chicago', '2025', '2 projects in 3 documents', ['P01', 'P01', 'P02']],
    ]) {
      await React.act(async () => {
        city.value = place;
        city.dispatchEvent(new window.Event('change', { bubbles: true }));
        year.value = completed;
        year.dispatchEvent(new window.Event('change', { bubbles: true }));
      });
      const query = document.querySelector('pre').textContent;
      assert.equal(query.trim().replace(/\s+/g, ' '), "SELECT COUNT(DISTINCT project_id) FROM documents WHERE city = '" + place + "' AND completed_year = " + completed);
      assert.equal(document.querySelector('[role=status] strong').textContent, summary);
      assert.deepEqual([...document.querySelectorAll('li strong')].map(item => item.textContent.slice(0, 3)), ids);
      assert.equal(!!document.querySelector('details'), !!ids.length);
    }
    assert.equal(network.mock.callCount(), 0);
  } finally {
    await React.act(async () => root.unmount());
    window.close();
  }
});
