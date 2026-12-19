import test from 'node:test';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { routeDocuments } from './routes.mjs';

const require = createRequire(import.meta.url);
const { render } = require('../.test-build/entry-server.js');

for (const pathname of Object.keys(routeDocuments)) {
  test(`editorial route ${pathname} contains content and valid accessible labels`, async () => {
    const html = await render(pathname);
    assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]));
    for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
      for (const id of match[1].split(' ')) assert.ok(ids.has(id), `Missing label target ${id}`);
    }
    assert.match(html, /Skip to content/);
    assert.match(html, /Main navigation/);
  });
}

test('trailing slash does not change page content or active navigation', async () => {
  assert.equal(await render('/work'), await render('/work/'));
  assert.match(await render('/work/'), /href="\/work" aria-current="page"/);
});

test('unknown and noncanonical-case routes render the not-found view', async () => {
  for (const path of ['/not-a-page', '/WORK']) {
    const page = JSDOM.fragment(await render(path));
    assert.equal(page.querySelector('h1').textContent, 'Page not found');
    assert.match(page.textContent, /This page doesn't exist/);
    assert.deepEqual([...page.querySelectorAll('main a')].map(a => a.getAttribute('href')), ['/work', '/']);
  }
});

test('mobile disclosure button precedes the links it reveals in keyboard order', async () => {
  const html = await render('/');
  assert.ok(html.indexOf('aria-controls="main-navigation"') < html.indexOf('id="main-navigation"'));
});

test('Home and Projects share actions, and existing section links still resolve', async () => {
  const home = JSDOM.fragment(await render('/'));
  const links = (root, selector) => [...root.querySelectorAll(selector)].map(a => [a.textContent, a.getAttribute('href')]);
  assert.equal(home.querySelector('h1').textContent, "Hi, I'm Adam.");
  assert.deepEqual(links(home, 'nav a'), [
    ['Projects', '/work'], ['Stack', '/stack'], ['Notes', '/notes'], ['Lab', '/lab'], ['About', '/about'],
  ]);
  assert.deepEqual(links(home, '.hero-actions a'), [['View projects', '/work'], ['More about me', '/about']]);
  for (const root of [home, JSDOM.fragment(await render('/work'))]) {
    assert.deepEqual(links(root, 'article .text-link'), [
      ['How this site works', '/work/platform'],
      ['Explore college stats', '/work/wnba-elite-impact'],
      ['Upload a photo', '/work/landscape-intelligence'],
      ['Clean your references', '/work/reference-cleaner'],
    ]);
  }
  const lab = JSDOM.fragment(await render('/lab'));
  for (const [, href] of links(home, '.lab-row')) {
    assert.ok(lab.getElementById(href.split('#')[1]));
  }
  assert.ok(JSDOM.fragment(await render('/stack')).getElementById('stack-heading'));
  assert.ok(JSDOM.fragment(await render('/work/reference-cleaner')).getElementById('cleaner-heading'));
});
