import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'correct-horse-battery';

let seq = 0;
export function uniqueEmail(label = 'user'): string {
  seq += 1;
  return `e2e-${label}-${Date.now()}-${seq}@pawbit.test`;
}

export async function registerViaUI(
  page: Page,
  options: { email?: string; displayName?: string; verify?: boolean } = {},
): Promise<{ email: string; displayName: string }> {
  const email = options.email ?? uniqueEmail();
  const displayName = options.displayName ?? 'E2E Tester';
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.locator('#auth-name').fill(displayName);
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(PASSWORD);
  await page.locator('#auth-confirm').fill(PASSWORD);
  await page.locator('#auth-age').selectOption('adult');
  await page.locator('#auth-agree').check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.getByText('Development mode')).toBeVisible();

  if (options.verify === false) {
    await page.getByRole('link', { name: /Skip for now/ }).click();
    await expect(page).toHaveURL(/\/adopt/);
    return { email, displayName };
  }

  await page.getByRole('link', { name: 'Verify email now' }).click();
  await expect(page).toHaveURL(/\/verify-email\?token=/);
  await expect(page.getByText(/Email verified/i)).toBeVisible();
  await page.getByRole('link', { name: /Continue to adoption/ }).click();
  await expect(page).toHaveURL(/\/adopt/);
  return { email, displayName };
}

export async function loginViaUI(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
