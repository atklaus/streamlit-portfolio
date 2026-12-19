import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Use the same combined Uvicorn server, native browser and assertions as local runs.
export default defineConfig(base, {
  testMatch: ['**/*.spec.ts', '**/*.review.ts'],
  forbidOnly: true,
  retries: 0,
  reporter: [
    ['line'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['junit', { outputFile: 'test-results/browser.xml' }],
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
