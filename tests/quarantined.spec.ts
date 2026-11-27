import { test, expect } from '@playwright/test';

// Example of a quarantined test. It MUST be listed in flaky/quarantine.json
// (owner, issue, date, SLA). It is excluded from PR/nightly gates and runs in the
// non-blocking "quarantine" job so we keep collecting data on it.
test('community page loads', { tag: ['@quarantine'] }, async ({ page }) => {
  await page.goto('/community/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
