import test from 'node:test';
import { JSDOM } from 'jsdom';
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
  for (const path of ['/not-a-page', '/WORK']) {
    const page = JSDOM.fragment(render(path));
    assert.equal(page.querySelector('h1').textContent, 'Page not found');
    assert.match(page.textContent, /This page doesn't exist/);
    assert.deepEqual([...page.querySelectorAll('main a')].map(a => a.getAttribute('href')), ['/work', '/']);
  }
});

test('mobile disclosure button precedes the links it reveals in keyboard order', () => {
  const html = render('/');
  assert.ok(html.indexOf('aria-controls="main-navigation"') < html.indexOf('id="main-navigation"'));
});

test('Home and Projects share actions, and existing section links still resolve', () => {
  const home = JSDOM.fragment(render('/'));
  const links = (root, selector) => [...root.querySelectorAll(selector)].map(a => [a.textContent, a.getAttribute('href')]);
  assert.equal(home.querySelector('h1').textContent, "Hi, I'm Adam.");
  assert.deepEqual(links(home, 'nav a'), [
    ['Projects', '/work'], ['Stack', '/stack'], ['Notes', '/notes'], ['Lab', '/lab'], ['About', '/about'],
  ]);
  assert.deepEqual(links(home, '.hero-actions a'), [['View projects', '/work'], ['More about me', '/about']]);
  for (const root of [home, JSDOM.fragment(render('/work'))]) {
    assert.deepEqual(links(root, 'article .text-link'), [
      ['How this site works', '/work/platform'],
      ['Try the model', '/work/wnba-elite-impact'],
      ['Upload a photo', '/work/landscape-intelligence'],
      ['Clean your references', '/work/reference-cleaner'],
    ]);
  }
  const lab = JSDOM.fragment(render('/lab'));
  for (const [, href] of links(home, '.lab-row')) {
    assert.ok(lab.getElementById(href.split('#')[1]));
  }
  assert.ok(JSDOM.fragment(render('/stack')).getElementById('stack-heading'));
  assert.ok(JSDOM.fragment(render('/work/reference-cleaner')).getElementById('cleaner-heading'));
});
