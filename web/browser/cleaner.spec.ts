import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

test('cleaner sample, upload, and export use the real FastAPI service', async ({ page }) => {
  await page.goto('/work/reference-cleaner/');
  await page.getByRole('button', { name: 'Analyze references' }).click();
  await expect(page.getByRole('heading', { name: 'Review results' })).toBeVisible();
  await page.getByRole('button', { name: 'Prepare exports' }).click();
  await expect(page.getByRole('button', { name: 'references_cleaned.csv' })).toBeVisible();
  const sample = page.waitForEvent('download');
  await page.getByRole('button', { name: 'references_cleaned.csv' }).click();
  const sampleBytes = await readFile((await (await sample).path())!);
  expect(sampleBytes.length).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Upload my files' }).click();
  await page.getByLabel('Scopus CSV or Web of Science TXT').setInputFiles(resolve('../projects/bibclean/fixtures/scopus_sample.csv'));
  await page.getByRole('button', { name: 'Analyze references' }).click();
  await expect(page.getByRole('heading', { name: 'Review results' })).toBeVisible();
  await page.getByRole('button', { name: 'Prepare exports' }).click();
  const upload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'references_cleaned.csv' }).click();
  expect(await readFile((await (await upload).path())!)).toEqual(sampleBytes);
});
test('review selections and combined sample export are operational', async ({ page }) => {
  await page.setViewportSize({width:375,height:820});
  await page.goto('/work/reference-cleaner/');
  await page.getByLabel('Auto-merge confidence').fill('100');
  await page.getByLabel('Review confidence').fill('0');
  await page.getByRole('button', { name: 'Analyze references' }).click();
  await page.getByRole('combobox').first().selectOption('merge');
  await page.getByRole('button', { name: 'Prepare exports' }).click();
  await expect(page.getByRole('button', { name: 'summary.json' })).toBeVisible();
  await page.getByRole('button', { name: 'Merge exports' }).click();
  await page.getByRole('button', { name: 'Analyze references' }).click();
  await expect(page.getByRole('heading', { name: 'Review results' })).toBeVisible();
  await page.getByRole('button', { name: 'Prepare exports' }).click();
  await expect(page.getByRole('button', { name: 'merged_cleaned.csv' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
