import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('landscape upload, model output and removal in dark mobile view', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({width:375, height:812});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/work/landscape-intelligence/');
  const input = page.getByLabel('Choose an image');
  await input.setInputFiles({name:'broken.png', mimeType:'image/png', buffer:Buffer.from('broken')});
  await expect(page.getByRole('alert')).toBeVisible();
  await input.setInputFiles(resolve('../static/images/frisbee.jpeg'));
  await page.getByRole('button', {name:'Classify image'}).click();
  await expect(page.getByRole('meter')).toHaveCount(6, {timeout:90000});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', {name:'Remove'}).click();
  await expect(page.getByRole('meter')).toHaveCount(0);
});
