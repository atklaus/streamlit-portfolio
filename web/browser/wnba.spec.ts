import { expect, test } from '@playwright/test';

test('WNBA sample selection, real model and stale result clearing', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/work/wnba-elite-impact/');
  await page.getByLabel('College').selectOption('UConn');
  await expect(page.getByLabel('Player')).toHaveValue('Breanna Stewart');
  await page.getByRole('button', {name:'Estimate elite impact'}).click();
  await expect(page.getByText('1.61% estimated chance')).toBeVisible({timeout:60000});
  await expect(page.getByText(/18 of the 20 stats were missing/)).toBeVisible();
  await expect(page.getByText(/below that cutoff/)).toBeVisible();
  await page.getByText('How did each stat affect the estimate?').click();
  await expect(page.locator('tbody tr')).toHaveCount(20);
  await expect(page.getByRole('cell', { name: 'Median' })).toHaveCount(18);
  await expect(page.getByRole('row', { name: /Points per game.*pg_pts/ })).toContainText('19.8');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByLabel('Player').selectOption('Paige Bueckers');
  await expect(page.locator('tbody')).toHaveCount(0);
  await expect(page.getByText(/estimated chance/)).toHaveCount(0);
});
