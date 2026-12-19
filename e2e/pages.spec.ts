import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { shot, stubPlaid } from './helpers';

const ROUTES: [string, string][] = [
  ['dashboard', '/'], ['spending-month', '/spending'], ['spending-week', '/spending?p=week'], ['spending-quarter', '/spending?p=quarter'], ['spending-year', '/spending?p=year'],
  ['recurring', '/recurring'], ['cards', '/cards'], ['transactions', '/transactions'], ['budgets', '/budgets'], ['accounts', '/accounts'], ['investments', '/investments'], ['more', '/more'],
];

for (const [name, url] of ROUTES) {
  test(`page: ${name}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/plaid|Failed to load resource/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
    await stubPlaid(page);
    const res = await page.goto(url, { waitUntil: 'networkidle' });
    expect(res?.status(), 'http status').toBe(200);
    await shot(page, info.project.name, name);
    await shot(page, info.project.name, `${name}--fold`, false);
    const findings = await audit(page, info, name);
    expect(errors, 'browser errors').toEqual([]);
    expect(findings.filter((f) => f.severity === 'error').map((f) => `${f.rule}: ${f.detail}`), 'ux errors').toEqual([]);
  });
}

test('page: not found', async ({ page }, info) => {
  const res = await page.goto('/does-not-exist');
  expect(res?.status()).toBe(404);
  await shot(page, info.project.name, 'not-found');
});

test('navigation: every tab reaches its page and marks itself current', async ({ page }, info) => {
  await stubPlaid(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  const mobile = (page.viewportSize()?.width ?? 0) < 768;
  const nav = mobile ? page.getByRole('navigation', { name: 'Main' }) : page.locator('aside');
  for (const [label, path] of [['Recurring', '/recurring'], ['Spending', '/spending'], ['Cards', '/cards'], ['Dashboard', '/']] as const) {
    await nav.getByRole('link', { name: label, exact: true }).click();
    await page.waitForURL((u) => u.pathname === path);
    if (mobile) await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
  }
  if (mobile) {
    await nav.getByRole('link', { name: 'More' }).click();
    await page.getByRole('link', { name: /Transactions/ }).click();
    await page.waitForURL('**/transactions');
    await expect(nav.getByRole('link', { name: 'More' })).toHaveAttribute('aria-current', 'page'); // sub-pages keep More highlighted
  }
  await shot(page, info.project.name, 'navigation', false);
});
