import { test, expect } from '@playwright/test';

test.describe('smoke', () => {
  test('home page has title', { tag: ['@smoke'] }, async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Playwright/);
  });

  test('get started link opens docs', { tag: ['@smoke'] }, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Get started' }).click();
    await expect(page).toHaveURL(/intro/);
    await expect(page.getByRole('heading', { name: 'Installation' })).toBeVisible();
  });
});
