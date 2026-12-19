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
  await page.locator('.lab-switch a[href="#ellipses"]').click();
  await page.getByLabel('Horizontal offset').fill('8');
  await page.getByRole('button',{name:'Run simulation'}).click();
  await expect(page.getByText('0.00 square units')).toBeVisible();
  await page.locator('.lab-switch a[href="#happy-prime"]').click();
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
  await page.locator('.lab-switch a[href="#ellipses"]').click();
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

test('draw a line, detect oscillation and keep a paused board across experiments', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.goto('/lab#life');
  await page.getByRole('button', {name: 'Clear', exact: true}).click();
  await page.locator('.life-grid').scrollIntoViewIfNeeded();
  const cell = (column: number) => page.getByLabel('Row 3, column ' + column, {exact: true});
  const start = (await cell(2).boundingBox())!;
  const end = (await cell(4).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2);
  await page.mouse.up();
  for (let i = 2; i <= 4; i++) await expect(cell(i)).toHaveAttribute('aria-pressed', 'true');
  const step = page.getByRole('button', {name: 'Step', exact: true});
  await step.click();
  await step.click();
  await expect(page.getByText(/Repeats every 2 generations/)).toBeVisible();
  await page.getByRole('button', {name: 'Restart', exact: true}).click();
  await page.getByRole('button', {name: 'Run', exact: true}).click();
  await page.locator('.lab-switch a[href="#happy-prime"]').click();
  await expect(page.locator('#life')).toBeHidden();
  await page.goBack();
  await expect(page.getByRole('button', {name: 'Resume'})).toBeVisible();
  await page.getByLabel('Edges').selectOption('bounded');
  await expect(page.getByText('Generation 0')).toBeVisible();
});

test('scrub the actual sample prefixes, resize the ellipses and recover from a missing sequence', async ({page}) => {
  await page.goto('/lab#ellipses');
  const progress = page.getByRole('slider', {name: 'Sampling progress'});
  await progress.press('Home');
  await expect(progress).toHaveAttribute('aria-valuetext', '20 points');
  await progress.press('End');
  await expect(progress).toHaveAttribute('aria-valuetext', '2,000 points');
  await page.getByLabel('Horizontal radius').fill('1');
  await expect(page.locator('#ellipses .lab-result')).toHaveText('0.00 square units');
  await page.route('**/book-draws.u16', route => route.fulfill({body: 'bad'}));
  await page.getByRole('combobox', {name: 'Experiment', exact: true}).selectOption('text');
  await page.getByRole('button', {name: 'Run simulation'}).click();
  await expect(page.getByRole('alert')).toContainText("Couldn't load");
  await page.unroute('**/book-draws.u16');
  await page.getByRole('button', {name: 'Run simulation'}).click();
  await expect(page.locator('#ellipses .lab-result')).toHaveText('3.11 square units');
  await page.getByLabel('Drag a focal point').selectOption('2');
  const handle = page.locator('.ellipse-handle');
  await handle.scrollIntoViewIfNeeded();
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y);
  await page.mouse.up();
  await expect(page.locator('[name=x2]')).not.toHaveValue('1');
  await expect(page.locator('[name=x1]')).toHaveValue('1');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('explore a number grid by keyboard and compare paths', async ({page}) => {
  await page.goto('/lab#happy-prime');
  await page.getByRole('button', {name: 'Pin 19 to compare'}).click();
  await page.getByRole('button', {name: 'Next step', exact: true}).click();
  await expect(page.locator('.prime-equation')).toHaveText('8² + 2² = 68');
  await page.locator('.prime-grid button').first().press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('#happy-prime .lab-result')).toHaveText('2 is not happy and prime.');
  await expect(page.locator('.prime-comparison')).toContainText('These paths never meet.');
  await page.getByRole('button', {name: 'Next 50'}).click();
  await expect(page.locator('.prime-grid button').first()).toHaveText('51');
});

test.describe('touch editing', () => {
  test.use({hasTouch: true, viewport: {width: 375, height: 812}});
  test('tap changes exactly one cell on a small board', async ({page}) => {
    await page.goto('/lab#life');
    await page.getByRole('button', {name: 'Clear', exact: true}).tap();
    const target = page.getByLabel('Row 12, column 12', {exact: true});
    await target.tap();
    await expect(target).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.life-grid [aria-pressed=true]')).toHaveCount(1);
    await target.tap();
    await expect(page.locator('.life-grid [aria-pressed=true]')).toHaveCount(0);
  });
});
