import { defineConfig, devices } from '@playwright/test';

const PORT = 4520;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Locally you can reuse an installed Chrome: PW_CHANNEL=chrome npm run test:e2e
    channel: process.env.PW_CHANNEL || undefined,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL || undefined }, grep: /@mobile/ },
  ],
  webServer: {
    // Expects a fresh build in dist/ (npm run test:e2e and CI build first).
    command: `npx cross-env PORT=${PORT} tsx api/_lib/server.ts`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
