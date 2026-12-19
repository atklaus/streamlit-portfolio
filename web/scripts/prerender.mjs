import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { render } from '../.prerender/entry-server.js';
import { metadata } from './routes.mjs';

const origin='https://databuilds.dev';
const production=process.env.DATABUILDS_RELEASE==='production';
const events=production && process.env.DATABUILDS_EVENTS==='enabled';
const template = await readFile(resolve('dist/index.html'), 'utf8');
if (!template.includes("<!--app-html-->")) throw new Error("Missing fresh Vite template. Run npm run build.");
const escape = s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
// Start downloading the selected app alongside React. Follow static imports
// only, so another project's code never enters the initial request.
const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
const routeEntries = {
  '/work/platform': 'PlatformExplorer',
  '/work/reference-cleaner': 'CleanerPage',
  '/work/wnba-elite-impact': 'Wnba',
  '/work/landscape-intelligence': 'Landscape',
  '/stack': 'StackExplorer',
  '/notes': 'NotesPage',
  '/lab': 'LabPage',
};
function preloads(pathname) {
  const page = routeEntries[pathname];
  if (!page) return '';
  const files = new Set();
  function collect(id) {
    const entry = manifest[id];
    if (!entry) throw new Error('Missing asset for ' + id);
    if (files.has(entry.file) || template.includes('"/' + entry.file + '"')) return;
    files.add(entry.file);
    (entry.imports ?? []).forEach(collect);
  }
  collect('src/components/' + page + '.tsx');
  return [...files].map(file => '<link rel="modulepreload" crossorigin href="/' + file + '">').join('\n    ');
}
for (const [pathname, [title,description]] of Object.entries(metadata)) {
  const directory = pathname === '/' ? 'dist' : 'dist'+pathname;
  await mkdir(directory, { recursive: true });
  const url=origin+pathname;
  const heading=escape(title)+' | DataBuilds';
  const rendered = await render(pathname);
  const html = template.replace(/<title>.*?<\/title>/, '<title>'+heading+'</title>')
    .replace(/<meta name="description"[^>]+>/, [
      '<meta name="description" content="'+escape(description)+'">',
      '<link rel="canonical" href="'+url+'">',
      '<meta property="og:type" content="website">',
      '<meta property="og:title" content="'+heading+'">',
      '<meta property="og:description" content="'+escape(description)+'">',
      '<meta property="og:url" content="'+url+'">',
      '<meta property="og:image" content="'+origin+'/og-image.png">',
      '<meta name="twitter:card" content="summary_large_image">',
      preloads(pathname),
      events ? '<meta name="databuilds-events" content="enabled">' : ''
    ].join('\n    '))
    .replace('noindex, nofollow', production?'index, follow':'noindex, nofollow')
    .replace('<!--app-html-->', ()=>rendered);
  await writeFile(directory+'/index.html', html);
}
await writeFile('dist/404.html', template.replace('<!--app-html-->', await render('/not-found'))
  .replace(/<title>.*?<\/title>/, '<title>Page not found | DataBuilds</title>')
  .replace(/<meta name="description"[^>]+>/, '<meta name="description" content="This page could not be found. Visit the homepage or browse Adam’s projects.">'));
await copyFile('../static/images/og_image_1200x630.png','dist/og-image.png');
await copyFile('../static/images/favicon.ico','dist/favicon.ico');
await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  Object.keys(metadata).map(path=>'  <url><loc>'+origin+path+'</loc></url>').join('\n')+'\n</urlset>\n');
if (production) await writeFile('dist/robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n');
console.log('Prerendered '+Object.keys(metadata).length+' routes plus 404 ('+(production?'production':'preview')+').');
