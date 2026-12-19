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
              path: resolve('review-screenshots', variant, name + suffix + '.png'),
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
            await expect(page.getByLabel('Player')).toBeEnabled();
          }
          await capture();

          if (route === '/work/wnba-elite-impact') {
            await page.getByLabel('College').selectOption('UConn');
            await expect(page.getByLabel('Player')).toHaveValue('Breanna Stewart');
            await page.getByRole('button', { name: 'Estimate elite impact' }).click();
            await expect(page.getByText('1.61% estimated chance')).toBeVisible({ timeout: 60000 });
            await capture('-prediction');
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
          } else if (route === '/work/reference-cleaner') {
            await page.getByLabel('Auto-merge confidence').fill('100');
            await page.getByLabel('Review confidence').fill('0');
            await page.getByRole('button', { name: 'Analyze references' }).click();
            await page.getByLabel('Decision for pair 1', { exact: true }).selectOption('merge');
            await expect(page.getByText(/1 approved · 0 kept separate/)).toBeVisible();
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
