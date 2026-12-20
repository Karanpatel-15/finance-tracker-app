import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const PORT = 3100;
export const E2E_DB = resolve('.e2e/finance.db');

/**
 * Visual and UX audit. Builds the app into its own folder (.next-e2e), runs it on :3100 against a throwaway
 * fixture database (Sandbox mode, no Plaid calls), then screenshots every page at phone, tablet and desktop sizes.
 * Your dev server and your real data are never touched.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: 'en-US', timezoneId: 'America/Chicago', trace: 'retain-on-failure' },
  projects: [
    { name: 'mobile', use: { ...devices['iPhone 14'], defaultBrowserType: 'chromium' } },
    { name: 'tablet', use: { ...devices['iPad (gen 7)'], defaultBrowserType: 'chromium' } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
    { name: 'wide', use: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 } },
    // The app is light only; an OS set to dark mode must not change how it looks.
    { name: 'desktop-dark', use: { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' } },
    { name: 'mobile-dark', use: { ...devices['iPhone 14'], defaultBrowserType: 'chromium', colorScheme: 'dark' } },
  ],
  webServer: {
    command: `npx next build && node e2e/seed.mjs && npx next start -H 127.0.0.1 -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/more`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { NEXT_DIST_DIR: '.next-e2e', PLAID_ENV: 'sandbox', DATABASE_PATH: E2E_DB, NEXT_TELEMETRY_DISABLED: '1' },
  },
});
