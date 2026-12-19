import { expect, test } from '@playwright/test';
test('all three experiments operate in browser', async({page})=>{
  await page.goto('/lab/');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.getByText('Generation 1')).toBeVisible();
  await page.getByRole('button',{name:'Clear',exact:true}).click();
  await expect(page.getByText('0 live cells')).toBeVisible();
  await page.getByLabel('Row 1, column 1',{exact:true}).click();
  await expect(page.getByLabel('Row 1, column 1',{exact:true})).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Row 1, column 2',{exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByLabel('Horizontal offset').fill('8');
  await page.getByRole('button',{name:'Run simulation'}).click();
  await expect(page.getByText('0.00 square units')).toBeVisible();
  await expect(page.locator('.number-sequence')).toHaveText('19 → 82 → 68 → 100 → 1');
  await page.getByLabel('Whole number').fill('1');
  await page.getByRole('button',{name:'Check number'}).click();
  await expect(page.getByText('1 is happy and not prime.')).toBeVisible();
  await page.getByLabel('Whole number').fill('4');
  await page.getByRole('button',{name:'Check number'}).click();
  await expect(page.getByText(/sequence loops forever/)).toBeVisible();
});

test('legacy scenarios and custom focal points', async ({page})=>{
  await page.goto('/lab#life');
  await page.getByLabel('Starting pattern').selectOption('Glider gun');
  await expect(page.getByText(/36 live cells/)).toBeVisible();
  await page.getByRole('combobox', { name: 'Experiment', exact: true }).selectOption('text');
  await page.getByRole('button',{name:'Run simulation'}).click();
  await expect(page.getByText('3.11 square units')).toBeVisible();
  await expect(page.getByText(/486 of 2,500 points/)).toBeVisible();
  await page.getByLabel('Width', { exact: true }).first().fill('0');
  await page.getByRole('button',{name:'Run simulation'}).click();
  await expect(page.getByRole('alert')).toContainText('Each width must exceed');
  await page.getByRole('combobox', { name: 'Experiment', exact: true }).selectOption('quick');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
