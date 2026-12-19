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

test('mobile tour follows a duplicate, switches scenarios and opens the relevant SQL', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const calls: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/')) calls.push(request.url());
  });
  await page.goto('/work/platform');
  await page.getByRole('button', { name: /Deduplicate/ }).click();
  const result = page.locator('.platform-diff > div:last-child dd');
  await expect(result).toHaveText(['A', '1']);
  await page.getByRole('button', { name: 'Two submissions' }).click();
  await expect(result).toHaveText(['A · B', '2']);
  await expect(page.locator('.platform-evidence pre')).toContainText('partition by dedupe_key');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(result).toHaveText(['2026-01-08', 'wnba_success', '2', '1']);
  await page.getByRole('button', { name: 'Inspect telemetry_submission_daily' }).click();
  await expect(page.locator('#lineage-model-heading')).toBeFocused();
  await expect(page.locator('#lineage-inspector pre')).toContainText('count(*) as submissions_count');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: /telemetry_submissions.submitted_at/ }).click();
  await expect(page.locator('#lineage-column-submitted_at')).toBeFocused();
  await expect(page.locator('#lineage-model-heading')).toHaveText('telemetry_submissions');
  await page.getByRole('button', { name: /Visits/ }).click();
  await page.getByLabel('Remove the session snapshot').check();
  await expect(result).toHaveText(['2026-01-08', '1', 'events']);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(result).toHaveText(['-1', '0']);
  await page.getByRole('button', { name: 'Previous' }).click();
  await page.getByLabel('Remove the session snapshot').uncheck();
  await expect(result).toHaveText(['2026-01-08', '1', 'session_snapshots']);
  expect(calls).toEqual([]);
});

test('search, reset and navigate direct dependencies by keyboard', async ({ page }) => {
  await page.goto('/work/platform');
  const directory = page.locator('.platform-directory');
  await directory.getByLabel('Layer').selectOption('Storage');
  await directory.getByLabel('Find a component').fill('Iceberg');
  await directory.getByRole('button', {name: /Apache Iceberg/}).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#platform-focus h3')).toHaveText('Apache Iceberg');
  await page.locator('.platform-related').getByRole('button', { name: /dbt & DuckDB/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#platform-focus h3')).toBeFocused();
  await expect(page.locator('#platform-focus h3')).toHaveText('dbt & DuckDB');
  await directory.getByRole('button', {name: 'Reset map'}).click();
  await expect(directory.getByLabel('Find a component')).toHaveValue('');
  await expect(page.locator('#platform-focus h3')).toHaveText('Event recorder');
  await page.getByLabel('Model layer').selectOption('marts');
  await page.getByLabel('Find a model or source').fill('pct_delta_vs_events');
  await expect(page.locator('.lineage-node')).toHaveCount(1);
  await page.locator('.lineage-node').click();
  await expect(page.locator('#lineage-inspector')).toContainText('DOUBLE');
  await page.getByRole('button', {name: 'Reset catalog'}).click();
  await expect(page.locator('.lineage-node')).toHaveCount(11);
});
