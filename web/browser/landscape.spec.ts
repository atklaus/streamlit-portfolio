import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('landscape upload, model output and removal in dark mobile view', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({width:375, height:812});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/work/landscape-intelligence/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Landscape Image Classifier');
  const input = page.getByLabel('Choose an image');
  await expect(input).toHaveAccessibleDescription(/25 MiB and 16 megapixels/);
  await input.setInputFiles({name:'broken.png', mimeType:'image/png', buffer:Buffer.from('broken')});
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', {name:'Classify image'})).toBeDisabled();
  await input.setInputFiles(resolve('../static/images/frisbee.jpeg'));
  await page.getByRole('button', {name:'Classify image'}).click();
  await expect(page.getByRole('meter')).toHaveCount(6, {timeout:90000});
  await expect(page.getByRole('meter', { name: 'Average score for forest' })).toBeVisible();
  const votes = await page.locator('.scene-result li small').allTextContents();
  expect(votes.reduce((sum, label) => sum + parseInt(label, 10), 0)).toBe(70);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', {name:'Remove'}).click();
  await expect(page.getByRole('meter')).toHaveCount(0);
});

test('a bundled sample supports map inspection without repeated inference', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({width:375, height:812});
  let requests = 0;
  page.on('request', request => { if (request.url().endsWith('/classify')) requests++; });
  await page.goto('/work/landscape-intelligence');
  await page.getByRole('button', { name: 'Chicago River' }).click();
  await page.getByRole('button', { name: 'Classify image' }).click();
  const map = page.getByRole('slider', { name: 'Inspect tile' });
  await expect(map).toBeVisible({timeout:90000});
  await map.press('End');
  const count = await map.getAttribute('aria-valuemax');
  await expect(map).toHaveAttribute('aria-valuenow', count!);
  await page.getByRole('button', {name:'Original photo'}).click();
  await expect(map.locator('svg')).toHaveCount(0);
  await page.getByLabel('Opacity').fill('72');
  await expect(map.locator('svg g')).toHaveAttribute('opacity','0.72');
  await map.click({ position:{x:2,y:2} });
  await expect(map).toHaveAttribute('aria-valuenow','1');
  await page.getByLabel('Boundaries').uncheck();
  expect(requests).toBe(1);
  await page.getByRole('button', {name:'Remove'}).click();
  await expect(map).toHaveCount(0);
});
