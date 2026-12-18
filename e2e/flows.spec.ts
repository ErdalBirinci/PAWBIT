import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PASSWORD, loginViaUI, registerViaUI, uniqueEmail } from './helpers';

const E2E_DB = process.env.PAWBIT_E2E_DB || path.join(os.tmpdir(), 'pawbit-e2e', 'pawbit-e2e.db');

test('landing page loads without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Your Browser Deserves/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Adopt Your First Pet/i }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /Twelve friends/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test('register, verify e-mail, adopt a companion and give water', async ({ page }) => {
  const { email } = await registerViaUI(page, { displayName: 'Adopt Tester' });
  await expect(page.getByRole('heading', { name: 'Adopt a companion' })).toBeVisible();

  await page.getByRole('button', { name: /^Choose / }).first().click();
  await expect(page.getByRole('heading', { name: 'Name your new friend' })).toBeVisible();
  await page.locator('#pet-name').fill('Pixel');
  await page.getByRole('button', { name: 'Adopt Pixel', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Welcome home/i })).toBeVisible();
  await expect(page.getByText('Adoption ceremony')).toBeVisible();

  await page.getByRole('button', { name: /Open Pixel's room/i }).click();
  await expect(page).toHaveURL(/\/play\/[^/?]+/);
  await expect(page.getByRole('button', { name: 'Skip tour' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip tour' }).click();

  // The egg hatches after about 20 seconds. Move hatch_at into the past in the temporary DB
  // instead of making the test sleep; the server still computes and returns the hatched state.
  const db = new DatabaseSync(E2E_DB);
  db.prepare('UPDATE pets SET hatch_at = ? WHERE name = ? AND user_id = (SELECT id FROM users WHERE email = ?)').run(
    Date.now() - 1000,
    'Pixel',
    email,
  );
  db.close();

  await page.reload();
  const water = page.getByRole('button', { name: 'Water', exact: true });
  const wake = page.getByRole('button', { name: 'Wake up', exact: true });
  await expect(water.or(wake)).toBeVisible({ timeout: 15_000 });

  if (await wake.isVisible()) {
    const wakeResponse = page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/api\/pets\/[^/]+\/actions$/.test(new URL(r.url()).pathname),
    );
    await wake.click();
    expect((await wakeResponse).status()).toBe(200);
    await expect(water).toBeVisible();
  }

  const actionResponse = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/api\/pets\/[^/]+\/actions$/.test(new URL(r.url()).pathname),
  );
  await water.click();
  const response = await actionResponse;
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.ok).toBe(true);
});

test('log out and log back in', async ({ page }) => {
  const { email, displayName } = await registerViaUI(page);
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav).toBeVisible();

  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();

  await loginViaUI(page, email);
  await expect(page).toHaveURL(/\/adopt|\/dashboard/);
  await page.goto('/dashboard');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.getByText(displayName).first()).toBeVisible();
});

test('developer membership switch changes the plan and back', async ({ page }) => {
  await registerViaUI(page);
  await page.goto('/membership');
  await expect(page.getByRole('heading', { name: 'Free to enjoy. Premium when you want more.' })).toBeVisible();
  await expect(page.getByText('Current plan: Free')).toBeVisible();

  await page.getByRole('button', { name: 'Set Premium' }).click();
  await expect(page.getByText('Current plan: Premium')).toBeVisible();
  await page.getByRole('button', { name: 'Set Free' }).click();
  await expect(page.getByText('Current plan: Free')).toBeVisible();
});

test('save a profile bio and download the data export JSON', async ({ page }) => {
  const { email } = await registerViaUI(page);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Make PAWBIT yours' })).toBeVisible();

  const bio = `E2E bio ${Date.now()}`;
  await page.locator('#set-bio').fill(bio);
  const profileResponse = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && r.url().endsWith('/api/auth/account/profile'),
  );
  await page.getByRole('button', { name: 'Save profile' }).click();
  expect((await profileResponse).status()).toBe(200);

  await page.reload();
  await expect(page.locator('#set-bio')).toHaveValue(bio);

  await page.getByRole('tab', { name: 'Data & account' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download my data/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('pawbit-data-export');
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const exported = JSON.parse(fs.readFileSync(downloadPath!, 'utf8'));
  expect(exported.account.email).toBe(email);
  expect(exported.profile.bio).toBe(bio);
});

test('keyboard-only login works with Tab and Enter', async ({ page, request }) => {
  const email = uniqueEmail('keyboard');
  const reg = await request.post('/api/auth/register', {
    data: {
      email,
      password: PASSWORD,
      displayName: 'Keyboard Tester',
      acceptTerms: true,
      acceptPrivacy: true,
      ageBand: 'adult',
    },
  });
  expect(reg.status()).toBe(201);

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.locator('#auth-email').focus();
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await expect(page.locator('#auth-password')).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Tab');
  const showPassword = page.getByRole('button', { name: 'Show password' });
  await expect(showPassword).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#auth-password')).toHaveAttribute('type', 'text');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/adopt|\/dashboard/);
});
