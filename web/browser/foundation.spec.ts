import { expect, test } from '@playwright/test';

const routes = [
  '/',
  '/work/',
  '/work/platform/',
  '/work/reference-cleaner/',
  '/work/wnba-elite-impact/',
  '/work/landscape-intelligence/',
  '/stack/',
  '/notes/',
  '/lab/',
  '/about/',
];
for (const colorScheme of ['dark', 'light'] as const)
  for (const width of [375, 768, 1440]) {
    test(`all editorial routes render and hydrate at ${width}px in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: 900 });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      for (const route of routes) {
        const response = await page.goto(route);
        expect(response?.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(page.getByRole('main')).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        expect(await page.locator('meta[name=robots]').getAttribute('content')).toContain('noindex');
      }
      expect(errors).toEqual([]);
    });
  }
test('diagram controls update the highlighted stage and explanation', async ({ page }) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByLabel('System', { exact: true })).toBeChecked();
    const diagram = page.locator('.architecture');
    const height = await diagram.evaluate(el => el.clientHeight);
    for (const [name, heading] of [
      ['Context', 'Finding the right information.'],
      ['Results', 'Does it actually help?'],
      ['Data', 'It starts with the data.'],
    ]) {
      const button = diagram.getByRole('button', { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(diagram.getByText(heading)).toBeVisible();
      await expect(diagram.locator('.diagram-explanation strong:visible')).toHaveCount(1);
      expect(await diagram.evaluate(el => el.clientHeight)).toBe(height);
    }
  }
});
test('theme follows system, then persists the explicit preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('Choose color theme').click();
  await page.getByRole('radio', { name: 'Light' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.locator('html').evaluate((el) => getComputedStyle(el).scrollBehavior)).toBe('auto');
  await page.getByLabel('Choose color theme').click();
  await page.getByRole('radio', { name: 'System' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Choose color theme')).toBeFocused();
});
test('mobile menu supports keyboard navigation and Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const open = page.getByRole('button', { name: 'Open navigation' });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Close navigation' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Projects' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await open.click();
  await page.getByRole('navigation').getByRole('link', { name: 'Stack' }).click();
  await expect(page).toHaveURL(/\/stack\/?$/);
  await expect(open).toBeVisible();
});

test.describe('mobile project navigation', () => {
  test.use({ hasTouch: true });
  test('switch projects by keyboard or touch without obscuring the active page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/work/wnba-elite-impact/');
    await expect(page.getByLabel('System', { exact: true })).toBeChecked();
    const projects = page.getByRole('navigation', { name: 'Project navigation' });
    const toggle = projects.getByText('Switch project');
    const first = projects.getByRole('link', { name: 'The DataBuilds platform' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(first).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.tap();
    await expect(first).toBeInViewport({ ratio: 1 });
    await page.getByRole('heading', { level: 1 }).tap({ position: { x: 5, y: 5 } });
    await expect(first).toBeHidden();
    await toggle.tap();
    await projects.getByRole('link', { name: 'Reference Cleaner' }).tap();
    await expect(page.getByRole('heading', { name: 'Reference Cleaner', level: 1 })).toBeVisible();
    await projects.getByRole('link', { name: 'All projects' }).tap();
    await expect(page.getByRole('heading', { name: 'My projects', level: 1 })).toBeVisible();
  });
});
