import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PAWBIT_E2E_PORT || 8797);
const E2E_DB = process.env.PAWBIT_E2E_DB || path.join(os.tmpdir(), 'pawbit-e2e', 'pawbit-e2e.db');
// Windows uses the installed Chrome; Linux CI uses the Playwright-managed Chromium.
const E2E_CHANNEL = process.env.PAWBIT_E2E_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined);
process.env.PAWBIT_E2E_DB = E2E_DB;
process.env.PAWBIT_E2E_PORT = String(PORT);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 75_000,
  expect: { timeout: 12_000 },
  reporter: [['list']],
  globalTeardown: './e2e/teardown.mjs',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...(E2E_CHANNEL ? { channel: E2E_CHANNEL } : {}),
    headless: true,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node e2e/server.mjs',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      ...process.env,
      PAWBIT_E2E_PORT: String(PORT),
      PAWBIT_E2E_DB: E2E_DB,
    },
  },
});
