import { expect, test } from '@playwright/test';

test('platform lineage follows real parsed model dependencies', async ({ page }) => {
  await page.goto('/work/platform/');
  await expect(page.locator('#lineage-model-heading')).toHaveText('fct_sessions_daily');
  await expect(page.locator('#lineage-inspector').getByRole('button', { name: 'stg_website_sessions', exact: true })).toBeVisible();
  await page.locator('#lineage-inspector').getByRole('button', { name: 'stg_website_sessions', exact: true }).click();
  await expect(page.locator('#lineage-model-heading')).toHaveText('stg_website_sessions');
  await expect(page.locator('#lineage-inspector').getByRole('button', { name: 'Sessions', exact: true })).toBeVisible();
  await page.getByLabel('Find a model or source').fill('submission');
  await expect(page.locator('.lineage-map').getByRole('button', { name: /telemetry_submission/ })).toHaveCount(2);
  await page.getByLabel('Find a model or source').fill('unfindable');
  await expect(page.getByRole('status')).toHaveText('No matching models. Try a different search.');
  await expect(page.getByText('Not measured here')).toBeVisible();
});
