import { expect, test } from '@playwright/test';

test('a direct essay link leads to a keyboard-operable query with matching passages', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/notes#better-data-better-intelligence');
  await expect(page.getByRole('article')).toHaveAccessibleName('Better data. Better intelligence.');
  await page.getByRole('link', { name: 'Try the SQL example' }).click();
  await expect(page).toHaveURL(/#count-projects$/);
  const query = page.locator('#count-projects');
  await expect(query.getByRole('status')).toContainText('2 projects in 3 documents');
  await query.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(query.getByRole('listitem')).toHaveCount(3);
  await query.getByLabel('City').selectOption('Milwaukee');
  await expect(query.locator('pre')).toContainText("city = 'Milwaukee'");
  await expect(query.getByRole('listitem')).toHaveCount(1);
  await expect(query.getByRole('listitem')).toContainText('Canal path');
  await query.getByLabel('Completion year').selectOption('2024');
  await expect(query.getByRole('status')).toContainText('no matching documents');
  await query.getByLabel('City').selectOption('Chicago');
  await expect(query.getByRole('status')).toHaveText('1 project in 1 document');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
