import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/** Plaid Link is not exercised here: stub its token call and block its script so runs are offline and deterministic. */
export async function stubPlaid(page: Page) {
  await page.route('**/api/link/token', (r) => r.fulfill({ json: { link_token: 'link-sandbox-e2e' } }));
  await page.route('**/cdn.plaid.com/**', (r) => r.abort());
}

export const shot = async (page: Page, project: string, name: string, full = true) => {
  mkdirSync(`screenshots/${project}`, { recursive: true });
  await page.waitForTimeout(250); // let chart and dialog animations settle
  await page.screenshot({ path: `screenshots/${project}/${name}.png`, fullPage: full, animations: 'disabled' });
};

