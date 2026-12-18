import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { registerViaUI } from './helpers';

interface A11ySummary {
  url: string;
  serious: { id: string; impact: string; help: string; nodes: number; targets: string[] }[];
  colorContrast: { nodes: number; targets: string[] } | null;
}

async function audit(page: Page): Promise<A11ySummary> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => ({
      id: v.id,
      impact: v.impact || 'unknown',
      help: v.help,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
    }));
  const contrast = results.violations.find((v) => v.id === 'color-contrast');
  return {
    url: new URL(page.url()).pathname,
    serious,
    colorContrast: contrast
      ? {
          nodes: contrast.nodes.length,
          targets: contrast.nodes.slice(0, 8).map((n) => n.target.join(' ')),
        }
      : null,
  };
}

test('public pages have no serious or critical axe violations', async ({ page }) => {
  const summaries: A11ySummary[] = [];
  for (const [pathName, heading] of [
    ['/', /Your Browser Deserves/i],
    ['/login', 'Welcome back'],
    ['/register', 'Create your account'],
    ['/privacy', 'Privacy Policy'],
  ] as const) {
    await page.goto(pathName);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    if (pathName !== '/') await expect(page.getByRole('heading', { level: 1, name: heading }).first()).toBeVisible();
    await page.waitForTimeout(300);
    summaries.push(await audit(page));
  }
  const failing = summaries.filter((s) => s.serious.length > 0);
  expect(failing, JSON.stringify(failing, null, 2)).toEqual([]);
});

test('dashboard has no serious or critical axe violations', async ({ page }) => {
  await registerViaUI(page);
  await page.goto('/dashboard');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.waitForTimeout(300);
  const summary = await audit(page);
  expect(summary.serious, JSON.stringify(summary, null, 2)).toEqual([]);
});

test('no horizontal overflow at 375px and 768px widths', async ({ page }) => {
  const issues: { viewport: string; path: string; scrollWidth: number; innerWidth: number }[] = [];

  async function checkPages(paths: string[], viewport: { width: number; height: number }) {
    await page.setViewportSize(viewport);
    for (const pathName of paths) {
      await page.goto(pathName);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(250);
      const dims = await page.evaluate(() => ({
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        innerWidth: window.innerWidth,
      }));
      if (dims.scrollWidth > dims.innerWidth + 1) {
        issues.push({ viewport: `${viewport.width}x${viewport.height}`, path: pathName, ...dims });
      }
    }
  }

  for (const viewport of [
    { width: 375, height: 768 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await checkPages(['/', '/login', '/register', '/privacy'], viewport);
  }

  await page.setViewportSize({ width: 375, height: 768 });
  await registerViaUI(page);
  for (const viewport of [
    { width: 375, height: 768 },
    { width: 768, height: 1024 },
  ]) {
    await checkPages(['/dashboard', '/settings', '/membership'], viewport);
  }

  expect(issues, JSON.stringify(issues, null, 2)).toEqual([]);
});
