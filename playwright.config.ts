import { defineConfig, devices } from '@playwright/test';

// Browser tests (F19): each plugin's built page runs inside a simulated SDP host, with canned REST
// data and no tenant (tests/browser). Every passing test also leaves a demo video in demo-videos/.
// Run `pnpm build` first; `pnpm test:browser` runs them, `pnpm test:demo` records slower videos.
const port = Number(process.env.HARNESS_PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '**/*.browser.ts',
  outputDir: 'playwright-output',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [
    [process.env.CI ? 'github' : 'list'],
    ['./tests/browser/support/junit-reporter.ts'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    video: { mode: 'on', size: { width: 1280, height: 720 } },
    screenshot: 'on',
    trace: 'retain-on-failure',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
  ],
  webServer: {
    command: 'node tests/browser/harness/server.mjs',
    url: `http://127.0.0.1:${port}/host.html`,
    env: { HARNESS_PORT: String(port) },
    reuseExistingServer: !process.env.CI,
  },
});
