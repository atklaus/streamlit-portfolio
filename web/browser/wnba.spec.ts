import { expect, test } from '@playwright/test';

test('WNBA sample selection, real model and stale result clearing', async ({ page }) => {
  await page.goto('/work/wnba-elite-impact/');
  await page.getByLabel('College').selectOption('UConn');
  await expect(page.getByLabel('Player')).toHaveValue('Breanna Stewart');
  await page.getByRole('button', {name:'Estimate elite impact'}).click();
  await expect(page.getByText('1.61% estimated chance')).toBeVisible({timeout:60000});
  await page.getByText('Inspect inputs and contributions').click();
  await expect(page.locator('tbody tr')).toHaveCount(20);
  await page.getByLabel('Player').selectOption('Paige Bueckers');
  await expect(page.locator('tbody')).toHaveCount(0);
});
