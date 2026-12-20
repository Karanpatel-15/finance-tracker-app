import { expect, test } from '@playwright/test';
import { audit } from './audit';
import { shot, stubPlaid } from './helpers';

test.describe.configure({ mode: 'serial' });
test.beforeEach(async ({ page }) => { await stubPlaid(page); });

test('cards: collapse and expand a card', async ({ page }, info) => {
  await page.goto('/cards', { waitUntil: 'networkidle' });
  const first = page.getByRole('button', { expanded: true }).first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page.getByRole('button', { expanded: false }).first()).toBeVisible();
  await shot(page, info.project.name, 'cards--collapsed');
  await page.getByRole('button', { expanded: false }).first().click();
  await expect(page.getByRole('button', { expanded: true }).first()).toBeVisible();
});

test('cards: mark used, then undo through the menu', async ({ page }, info) => {
  await page.goto('/cards', { waitUntil: 'networkidle' });
  const row = page.locator('div.py-3\\.5', { hasText: 'Peloton credit' }).first();
  await row.getByRole('button', { name: 'Mark used' }).click();
  await expect(row.getByText('Used', { exact: true })).toBeVisible();
  await shot(page, info.project.name, 'cards--marked-used', false);
  await row.getByRole('button', { name: /More options for Peloton/ }).click();
  await shot(page, info.project.name, 'cards--benefit-menu', false);
  await page.getByRole('menuitem', { name: 'Mark as not used' }).click();
  await expect(row.getByRole('button', { name: 'Mark used' })).toBeVisible();
});

test('cards: review dialog groups the purchase with its credit', async ({ page }, info) => {
  await page.goto('/cards', { waitUntil: 'networkidle' });
  const row = page.locator('div.py-3\\.5', { hasText: 'StubHub' }).first();
  await row.getByRole('button', { name: /More options for/ }).click();
  await page.getByRole('menuitem', { name: 'Link transactions…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Linked to this benefit')).toBeVisible();
  await expect(dialog.getByText('StubHub').first()).toBeVisible();
  await shot(page, info.project.name, 'cards--link-dialog', false);
  const found = await audit(page, info, 'cards--link-dialog');
  expect(found.filter((f) => f.severity === 'error')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('cards: period strip opens that period', async ({ page }, info) => {
  await page.goto('/cards', { waitUntil: 'networkidle' });
  const cell = page.getByRole('listitem', { name: /Jan to Jun/ }).first();
  await cell.scrollIntoViewIfNeeded();
  await shot(page, info.project.name, 'cards--period-strip', false);
  await cell.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shot(page, info.project.name, 'cards--period-dialog', false);
  await page.keyboard.press('Escape');
});

test('spending: switch period and pick an earlier bar', async ({ page }, info) => {
  await page.goto('/spending', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'week', exact: true }).click();
  await page.waitForURL('**/spending?p=week');
  await page.getByRole('list').getByRole('listitem').first().click();
  await expect(page).toHaveURL(/at=/);
  await shot(page, info.project.name, 'spending--earlier-week');
  const found = await audit(page, info, 'spending--earlier-week');
  expect(found.filter((f) => f.severity === 'error')).toEqual([]);
});

test('transactions: search, recategorize and filter', async ({ page }, info) => {
  await page.goto('/transactions', { waitUntil: 'networkidle' });
  await page.getByPlaceholder(/Search/).fill('netflix');
  await expect(page.locator('text=Netflix >> visible=true').first()).toBeVisible();
  await shot(page, info.project.name, 'transactions--search');
  await page.getByPlaceholder(/Search/).fill('zzzz-nothing');
  await expect(page.locator('text=No transactions match. >> visible=true').first()).toBeVisible();
  await shot(page, info.project.name, 'transactions--empty-result', false);
  await page.getByPlaceholder(/Search/).fill('');
  await page.goto('/transactions?category=UNCATEGORIZED', { waitUntil: 'networkidle' });
  await expect(page.locator('text=Unknown merchant LLC >> visible=true').first()).toBeVisible();
  await shot(page, info.project.name, 'transactions--uncategorized', false);
});

test('recurring: hide a charge and restore it', async ({ page }, info) => {
  await page.goto('/recurring', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Hide Netflix/ }).first().click();
  await expect(page.getByText('Hidden (1)')).toBeVisible();
  await page.getByText('Hidden (1)').click();
  await shot(page, info.project.name, 'recurring--hidden');
  await page.getByRole('button', { name: /^Show Netflix/ }).click();
  await expect(page.getByText('Hidden (1)')).toBeHidden();
});

test('dashboard: swipe the summary cards', async ({ page }, info) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const strip = page.getByLabel('Summary cards');
  await strip.evaluate((el) => el.scrollTo({ left: el.clientWidth * 0.9 }));
  await shot(page, info.project.name, 'dashboard--second-card', false);
  await strip.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await shot(page, info.project.name, 'dashboard--last-card', false);
});

test('budgets: edit a category limit', async ({ page }, info) => {
  await page.goto('/budgets', { waitUntil: 'networkidle' });
  const input = page.getByRole('spinbutton').first();
  await input.fill('650');
  await input.blur();
  await shot(page, info.project.name, 'budgets--edited', false);
});

test('keyboard: focus is visible and reaches content', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'keyboard check is for wide screens');
  await page.goto('/', { waitUntil: 'networkidle' });
  const rings: string[] = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    rings.push(await page.evaluate(() => { const e = document.activeElement as HTMLElement | null; if (!e || e === document.body) return 'none'; const s = getComputedStyle(e); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? 'outline' : s.boxShadow !== 'none' ? 'ring' : 'MISSING'; }));
  }
  expect(rings, 'every focused control shows an outline or ring').not.toContain('MISSING');
});

test('appearance: choose dark, keep it after reload, go back to system', async ({ page }, info) => {
  await page.goto('/more', { waitUntil: 'networkidle' });
  const html = page.locator('html');
  const sys = info.project.name.endsWith('-dark');
  await expect(html).toHaveClass(sys ? /dark/ : /^(?!.*dark).*$/);
  const group = page.getByRole('radiogroup', { name: 'Appearance' });
  await group.getByRole('radio', { name: 'Dark' }).click();
  await expect(html).toHaveClass(/dark/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(html).toHaveClass(/dark/); // no flash back to light
  await shot(page, info.project.name, 'more--forced-dark', false);
  await group.getByRole('radio', { name: 'Light' }).click();
  await expect(html).not.toHaveClass(/dark/);
  await shot(page, info.project.name, 'more--forced-light', false);
  await group.getByRole('radio', { name: 'System' }).click();
  await expect(html).toHaveClass(sys ? /dark/ : /^(?!.*dark).*$/);
});
