import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { routeDocuments } from './routes.mjs';

const require = createRequire(import.meta.url);
const { render } = require('../.test-build/entry-server.js');

for (const pathname of Object.keys(routeDocuments)) {
  test(`editorial route ${pathname} contains content and valid accessible labels`, () => {
    const html = render(pathname);
    assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]));
    for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
      for (const id of match[1].split(' ')) assert.ok(ids.has(id), `Missing label target ${id}`);
    }
    assert.match(html, /Skip to content/);
    assert.match(html, /Main navigation/);
  });
}

test('trailing slash does not change page content or active navigation', () => {
  assert.equal(render('/work'), render('/work/'));
  assert.match(render('/work/'), /href="\/work" aria-current="page"/);
});

test('unknown and noncanonical-case routes render the not-found view', () => {
  assert.match(render('/not-a-page'), /This page doesn’t exist/);
  assert.match(render('/WORK'), /This page doesn’t exist/);
});

test('mobile disclosure button precedes the links it reveals in keyboard order', () => {
  const html = render('/');
  assert.ok(html.indexOf('aria-controls="main-navigation"') < html.indexOf('id="main-navigation"'));
});
