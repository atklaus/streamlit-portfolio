import { defineConfig } from '@playwright/test';

const localPort = process.env.DATABUILDS_BROWSER_PORT;

export default defineConfig({
  testDir: './browser',
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:' + (localPort ? Number(localPort) : 4173),
    browserName: 'chromium',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
      ...(localPort ? { chromiumSandbox: true } : {}),
    },
  },
  webServer: localPort ? [] : [{
    command: '"' + (process.env.DATABUILDS_API_PYTHON || 'api/.venv/bin/python') + '" -m uvicorn api.site:app --host 127.0.0.1 --port 4173 --no-access-log',
    cwd: '..',
    url: 'http://127.0.0.1:4173/api/v1/health',
    env: { DATABUILDS_TELEMETRY:'off', TF_NUM_INTRAOP_THREADS:'2', TF_NUM_INTEROP_THREADS:'1' },
    reuseExistingServer: false,
  }],
});
