import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { routeDocuments } from './routes.mjs';

test('all public navigation destinations have route documents', () => {
  assert.deepEqual(Object.keys(routeDocuments), ['/', '/work', '/work/platform', '/work/reference-cleaner', '/work/wnba-elite-impact', '/work/landscape-intelligence', '/stack', '/notes', '/lab', '/about']);
});

test('preview remains non-indexable and does not enable telemetry', async () => {
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /noindex, nofollow/);
  assert.doesNotMatch(index, /googletagmanager|google-analytics|R2_ACCESS_KEY/);
});

test('demos use verified routes or the maintained Streamlit origin', async () => {
  const content = await readFile(new URL('../src/content/projects.ts', import.meta.url), 'utf8');
  const destinations = [...content.matchAll(/href: '([^']+)'/g)].map(match => match[1]);
  assert.equal(destinations.length, 7);
  assert.ok(destinations.every(href => href in routeDocuments || href.startsWith('https://databuilds.dev/app/')));
});
