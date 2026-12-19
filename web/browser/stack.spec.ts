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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
