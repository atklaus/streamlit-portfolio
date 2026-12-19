import { readFileSync } from 'node:fs';
export const metadata = JSON.parse(readFileSync(new URL('../src/content/routes.json',import.meta.url),'utf8'));
export const routeDocuments = Object.fromEntries(Object.entries(metadata).map(([path,[title]])=>[path,title]));
