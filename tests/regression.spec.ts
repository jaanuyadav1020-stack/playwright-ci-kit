import { test, expect } from '@playwright/test';

test.describe('regression', () => {
  test('docs navigation is visible', { tag: ['@regression'] }, async ({ page }) => {
    await page.goto('/docs/intro');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  });

  test('search dialog opens', { tag: ['@regression'] }, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Search/ }).click();
    await expect(page.getByPlaceholder(/Search docs/i)).toBeVisible();
  });
});
