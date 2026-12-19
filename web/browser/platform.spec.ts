import { expect, test } from '@playwright/test';

test('platform lineage follows real parsed model dependencies', async ({ page }) => {
  await page.goto('/work/platform/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How this site works');
  await expect(page.getByText(/Collection is off in preview builds/)).toBeVisible();
  await page.getByText('How I count visits and check the results').click();
  await expect(page.getByRole('link', { name: 'Read the dbt test definitions' })).toHaveAttribute('href', /models\/schema\.yml$/);
  await expect(page.locator('#lineage-model-heading')).toHaveText('fct_sessions_daily');
  await expect(page.locator('#lineage-inspector').getByRole('button', { name: 'stg_website_sessions', exact: true })).toBeVisible();
  await page.locator('#lineage-inspector').getByRole('button', { name: 'stg_website_sessions', exact: true }).click();
  await expect(page.locator('#lineage-model-heading')).toHaveText('stg_website_sessions');
  await expect(page.locator('#lineage-model-heading')).toBeFocused();
  await expect(page.locator('#lineage-inspector').getByRole('button', { name: 'Sessions', exact: true })).toBeVisible();
  await page.getByLabel('Find a model or source').fill('submission');
  await expect(page.locator('.lineage-map').getByRole('button', { name: /telemetry_submission/ })).toHaveCount(2);
  await page.getByLabel('Find a model or source').fill('unfindable');
  await expect(page.getByRole('status')).toHaveText('No matching models or sources. Try a different search.');
  await expect(page.getByText('Live data and test results')).toBeVisible();
  await expect(page.getByText('Not included in this snapshot')).toBeVisible();
  await expect(page.getByText(/when the tables last updated/)).toBeVisible();
});
