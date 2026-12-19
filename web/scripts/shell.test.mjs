import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { routeDocuments } from './routes.mjs';

const require = createRequire(import.meta.url);
const { render } = require('../.test-build/entry-server.js');

test('only project pages link to the index and all siblings through the project switcher', async () => {
  const routes = Object.keys(routeDocuments);
  const index = JSDOM.fragment(await render('/work'));
  const projects = [...index.querySelectorAll('article .text-link')].map(link => link.getAttribute('href'));
  assert.deepEqual(new Set(projects), new Set(routes.filter(path => path.startsWith('/work/'))));
  for (const route of [...routes, '/work/missing']) {
    const page = JSDOM.fragment(await render(route === '/' ? route : route + '/'));
    const nav = page.querySelector('.project-navigation');
    assert.equal(Boolean(nav), projects.includes(route), route);
    if (!nav) continue;
    assert.equal(page.querySelector('#main-navigation [aria-current=location]').getAttribute('href'), '/work');
    assert.deepEqual([...nav.querySelectorAll('a')].map(link => link.getAttribute('href')),
      ['/work', ...projects.filter(path => path !== route)]);
  }
});

test('navigation, appearance and project controls dismiss without stealing focus', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://preview.invalid/work/platform' });
  const { window } = dom;
  Object.assign(globalThis, {
    window, document: window.document, localStorage: window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  const { act, createElement } = require('react');
  const { createRoot } = require('react-dom/client');
  const { Layout } = require('../.test-build/components/Layout.js');
  const root = createRoot(document.getElementById('root'));
  t.after(async () => {
    await act(() => root.unmount());
    window.close();
  });
  await act(() => root.render(createElement(Layout, { pathname: '/work/platform' }, createElement('button', null, 'Run'))));
  const menu = document.querySelector('.menu-button');
  const project = document.querySelector('.project-picker');
  const theme = document.querySelector('.theme-picker');
  const run = document.querySelector('main button');
  await act(() => menu.click());
  assert.equal(menu.getAttribute('aria-expanded'), 'true');
  await act(() => theme.querySelector('summary').focus());
  assert.equal(menu.getAttribute('aria-expanded'), 'false');
  await act(() => theme.querySelector('summary').click());
  assert.ok(theme.open);
  await act(() => run.dispatchEvent(new window.Event('pointerdown', { bubbles: true })));
  assert.ok(!theme.open);
  const summary = project.querySelector('summary');
  await act(() => summary.click());
  const link = project.querySelector('a');
  await act(() => link.focus());
  assert.ok(project.open);
  await act(() => link.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.ok(!project.open);
  assert.equal(document.activeElement, summary);
  await act(() => summary.click());
  await act(() => run.focus());
  assert.ok(!project.open);
  assert.equal(document.activeElement, run);
});
