import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
import base from './playwright.config';

const output = process.env.DATABUILDS_BROWSER_OUTPUT || '.';

// Use the same combined Uvicorn server, native browser and assertions as local runs.
export default defineConfig(base, {
  testMatch: ['**/*.spec.ts', '**/*.review.ts'],
  forbidOnly: true,
  retries: 0,
  outputDir: resolve(output, 'test-results'),
  reporter: [
    ['line'],
    ['html', { open: 'never', outputFolder: resolve(output, 'playwright-report') }],
    ['junit', { outputFile: resolve(output, 'test-results/browser.xml') }],
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
