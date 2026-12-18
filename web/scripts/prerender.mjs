import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { render } from '../.prerender/entry-server.js';
import { routeDocuments } from './routes.mjs';

const template = await readFile(resolve('dist/index.html'), 'utf8');
for (const [pathname, title] of Object.entries(routeDocuments)) {
  const directory = pathname === '/' ? 'dist' : `dist${pathname}`;
  await mkdir(directory, { recursive: true });
  const html = template.replace('<!--app-html-->', render(pathname))
    .replace(/<title>.*?<\/title>/, `<title>${title} | DataBuilds</title>`);
  await writeFile(`${directory}/index.html`, html);
}
await writeFile('dist/404.html', template.replace('<!--app-html-->', render('/not-found'))
  .replace(/<title>.*?<\/title>/, '<title>Page not found | DataBuilds</title>'));
console.log(`Prerendered ${Object.keys(routeDocuments).length} route documents and 404.html.`);
