import { expect, test } from '@playwright/test';

test('stack profile and selected layer persist in a shareable URL', async ({ page }) => {
  await page.goto('/stack/?profile=hosted&layer=storage');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The open-source data stack.');
  await expect(page.getByRole('link', { name: 'how this site works' })).toHaveAttribute('href', '/work/platform');
  await expect(page.getByRole('button', { name: 'Small hosted service' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#stack-inspector').getByRole('link', { name: 'Cloudflare R2' })).toBeVisible();
  await expect(page.locator('#stack-inspector')).toContainText('Commercial service');
  await page.getByRole('button', { name: 'Local workstation' }).click();
  await expect(page.locator('#stack-inspector').getByRole('link', { name: 'Apache Parquet' })).toBeVisible();
  await expect(page.locator('#stack-inspector').getByText('Cloudflare R2')).toHaveCount(0);
  await page.getByRole('button', { name: /Run a model Ollama/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#stack-layer-heading')).toHaveText('Run a model');
  await expect(page.locator('#stack-inspector')).toContainText('model terms vary');
  await expect(page).toHaveURL(/profile=local&layer=inference/);
  await page.reload();
  await expect(page.locator('#stack-layer-heading')).toHaveText('Run a model');
});

test('stack explorer fits a small screen and invalid selection falls back safely', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/stack/?profile=bad&layer=missing');
  await expect(page.locator('#stack-layer-heading')).toHaveText('Transform data');
  await expect(page.locator('#stack-inspector')).toContainText('DuckDB is one of my favorite tools');
  await page.getByRole('button', { name: /Keep it running/ }).click();
  await expect(page.locator('#stack-layer-heading')).toHaveText('Keep it running');
  await expect(page.locator('#stack-layer-heading')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test('editing storage repairs the engine, survives reload and compares with the original', async ({ page }) => {
  await page.goto('/stack/?profile=hosted&layer=storage&untrusted=remove');
  await page.getByRole('radio', { name: /PostgreSQL tables/ }).check();
  await expect(page.getByRole('button', { name: /Transform data PostgreSQL views/ })).toBeVisible();
  await expect(page).not.toHaveURL(/untrusted/);
  await page.getByRole('combobox', { name: 'Compare with' }).selectOption('hosted');
  await page.reload();
  await expect(page.locator('.stack-compare table')).toContainText('DuckDB with dbt');
  await page.getByRole('button', { name: /Transform data/ }).click();
  await expect(page.getByRole('radio', { name: /DuckDB SQL/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Reset setup' }).click();
  await expect(page.getByRole('radio', { name: 'DuckDB with dbt' })).toBeChecked();
  await expect(page.locator('.stack-compare table')).toHaveCount(0);
});

test('mobile guide can recommend search without generating an answer', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/stack/');
  await page.locator('.stack-guide summary').click();
  await page.getByRole('combobox', { name: /How should people find answers/ }).selectOption('search');
  await expect(page.locator('.stack-guide')).toContainText('skip generation');
  await page.getByRole('button', { name: 'Use this setup' }).click();
  await expect(page.locator('#stack-layer-heading')).toHaveText('Find information');
  await expect(page.locator('#stack-inspector')).toContainText('pgvector');
  await page.getByRole('button', { name: /Run a model/ }).click();
  await expect(page.getByRole('radio', { name: 'Skip generation' })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
