import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  // Retries ONLY in CI. Locally a failure is a failure.
  // Anything that passes on retry is recorded by the flaky reporter, never hidden.
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },

  reporter: [
    [isCI ? 'github' : 'list'],
    // Native HTML report (single run). Nightly shards use blob + merge-reports instead.
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['allure-playwright', {
      resultsDir: 'allure-results',
      detail: true,
      suiteTitle: false,
      environmentInfo: {
        BASE_URL: process.env.BASE_URL ?? 'https://playwright.dev',
        CI: String(isCI),
        COMMIT: process.env.GITHUB_SHA ?? 'local',
      },
    }],
    // Tracks tests that failed then passed on retry => "flaky".
    ['./reporters/flaky-reporter.ts', { outputDir: 'flaky-results' }],
    // Needed so nightly shards can be merged into one HTML report.
    ...(process.env.PW_BLOB ? [['blob', { outputDir: 'blob-report' }] as [string, object]] : []),
  ],

  use: {
    baseURL: process.env.BASE_URL ?? 'https://playwright.dev',
    // Trace, screenshot and video are kept for every failed attempt (incl. the retry).
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
