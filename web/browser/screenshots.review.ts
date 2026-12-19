import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const routes = JSON.parse(readFileSync(new URL('../src/content/routes.json', import.meta.url), 'utf8'));

const viewports = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

for (const colorScheme of ['light', 'dark'] as const) {
  for (const viewport of viewports) {
    const variant = colorScheme + '-' + viewport.width;
    test.describe(variant, () => {
      test.use({ viewport, colorScheme });
      for (const route of Object.keys(routes)) {
        test('review ' + route, async ({ page }) => {
          const errors: string[] = [];
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text());
          });
          const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '-');
          const capture = async (suffix = '') => {
            // Form actions scroll the viewport. Return to the document origin so
            // fixed offscreen controls stay outside Chromium's full-page capture.
            await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
            await page.screenshot({
              path: resolve(process.env.DATABUILDS_BROWSER_OUTPUT || '.', 'review-screenshots', variant, name + suffix + '.png'),
              fullPage: true,
              animations: 'disabled',
            });
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          };

          expect((await page.goto(route))?.status()).toBe(200);
          await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
          // The system radio becomes checked only after the React effect runs.
          await expect(page.getByLabel('System', { exact: true })).toBeChecked();
          if (route === '/work/wnba-elite-impact') {
            await expect(page.getByRole('combobox', { name: 'Player', exact: true })).toBeEnabled();
          }
          await capture();

          if (route === '/work/wnba-elite-impact') {
            await page.getByLabel('College').selectOption('UConn');
            await expect(page.getByRole('combobox', { name: 'Player', exact: true })).toHaveValue('Breanna Stewart');
            await page.getByRole('button', { name: 'Explore college stats' }).click();
            await expect(page.getByRole('heading', { name: '20 of 20 inputs available' })).toBeVisible({ timeout: 60000 });
            await capture('-prediction');
            await page.getByLabel('Compare with').selectOption({ label: 'Paige Bueckers · UConn · 2025' });
            await expect(page.locator('.wnba-rows')).toBeVisible();
            await page.getByRole('button', { name: /^8 extra award entries,/ }).click();
            await capture('-comparison');
            const file = page.waitForEvent('download');
            await page.getByRole('link', { name: 'Download the original study (PDF)' }).click();
            const study = await readFile('../projects/wnba_success/assets/Predicting_WNBA_Success.pdf');
            expect(await readFile(await (await file).path())).toEqual(study);
          } else if (route === '/work/landscape-intelligence') {
            test.setTimeout(120000);
            await page.getByLabel('Choose an image').setInputFiles(resolve('../static/images/frisbee.jpeg'));
            await page.getByRole('button', { name: 'Classify image' }).click();
            await expect(page.getByRole('meter')).toHaveCount(6, { timeout: 90000 });
            await expect(page.getByText(/px · 70 tiles/)).toBeVisible();
            await capture('-classification');
            await page.getByRole('slider', { name: 'Inspect tile' }).press('End');
            await expect(page.getByRole('slider', { name: 'Inspect tile' })).toHaveAttribute('aria-valuenow', '70');
            await capture('-last-tile');
          } else if (route === '/work/platform') {
            await page.getByRole('button', { name: /Deduplicate/ }).click();
            await page.getByRole('button', { name: 'Two submissions' }).click();
            await expect(page.locator('.platform-evidence pre')).toContainText('partition by dedupe_key');
            await capture('-trace');
          } else if (route === '/stack') {
            await page.goto('/stack?profile=hosted&layer=storage&storage=tables&transform=views&compare=hosted');
            await expect(page.locator('.stack-compare table')).toContainText('DuckDB with dbt');
            await capture('-compare');
          } else if (route === '/notes') {
            await page.locator('#count-projects summary').click();
            await capture('-passages');
          } else if (route === '/lab') {
            await page.locator('.lab-switch a[href="#ellipses"]').click();
            await expect(page.locator('#ellipses .lab-result')).toBeVisible();
            await capture('-ellipses');
            await page.locator('.lab-switch a[href="#happy-prime"]').click();
            await expect(page.locator('#happy-prime .number-sequence')).toBeVisible();
            await capture('-happy-prime');
          } else if (route === '/work/reference-cleaner') {
            await page.getByLabel('Auto-merge score').fill('100');
            await page.getByLabel('Review score').fill('0');
            await page.getByRole('button', { name: 'Analyze references' }).click();
            await page.getByLabel('Decision for pair 1', { exact: true }).selectOption('merge');
            await expect(page.getByText(/1 approved · 0 kept separate/)).toBeVisible();
            await page.locator('#review-pair-1 summary').click();
            await capture('-review');
            await page.getByRole('button', { name: 'Prepare exports' }).click();
            await expect(page.getByRole('button', { name: 'summary.json' })).toBeVisible();
            const file = page.waitForEvent('download');
            await page.getByRole('button', { name: 'summary.json' }).click();
            const summary = JSON.parse(await readFile(await (await file).path(), 'utf8'));
            expect(summary.approved_review_pairs).toBe(1);
            await capture('-exports');
          }
          expect(errors).toEqual([]);
        });
      }
    });
  }
}
