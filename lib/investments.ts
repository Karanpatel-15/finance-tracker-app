import { all } from './db';

export interface InvAccount {
  account_id: string; item_id: string; institution: string | null; name: string; mask: string | null; subtype: string | null; balance: number;
}
export interface Holding {
  account_id: string; account_name: string; name: string; ticker: string | null; type: string; is_cash: boolean;
  quantity: number; price: number | null; value: number; cost_basis: number | null; gain: number | null;
}
export interface Allocation { label: string; amount: number }

const TYPE_LABEL: Record<string, string> = {
  equity: 'Stocks', etf: 'ETFs', 'mutual fund': 'Mutual funds', 'fixed income': 'Bonds', cash: 'Cash', cryptocurrency: 'Crypto', derivative: 'Options', loan: 'Loans', other: 'Other',
};
export const typeLabel = (t: string | null | undefined) => TYPE_LABEL[(t ?? 'other').toLowerCase()] ?? 'Other';

/** Investment accounts (401k, brokerage, IRA, HSA) with their cached balances. */
export function investmentAccounts(): InvAccount[] {
  return all<InvAccount>(
    `SELECT a.account_id, a.item_id, i.institution_name AS institution, a.name, a.mask, a.subtype, COALESCE(a.balance_current,0) AS balance
     FROM accounts a JOIN items i ON i.item_id=a.item_id WHERE a.type='investment' ORDER BY i.institution_name, a.balance_current DESC`,
  ).map((a) => ({ ...a }));
}

export function holdings(): Holding[] {
  return all<{ account_id: string; account_name: string; name: string | null; ticker: string | null; security_type: string | null; is_cash: number; quantity: number; price: number | null; value: number; cost_basis: number | null }>(
    `SELECT h.account_id, a.name AS account_name, h.name, h.ticker, h.security_type, h.is_cash, h.quantity, h.price, h.value, h.cost_basis
     FROM holdings h JOIN accounts a ON a.account_id=h.account_id ORDER BY h.value DESC`,
  ).map((h) => ({
    account_id: h.account_id, account_name: h.account_name, name: h.name ?? h.ticker ?? 'Unknown security', ticker: h.ticker,
    type: h.is_cash ? 'cash' : (h.security_type ?? 'other'), is_cash: !!h.is_cash, quantity: h.quantity, price: h.price, value: h.value,
    cost_basis: h.cost_basis, gain: h.cost_basis != null && h.cost_basis > 0 ? h.value - h.cost_basis : null,
  }));
}

/** Items that hold investments but whose holdings we could not read (the Investments product was never consented to). */
export function itemsNeedingConsent(): { item_id: string; institution: string | null }[] {
  return all<{ item_id: string; institution: string | null }>(
    `SELECT DISTINCT i.item_id, i.institution_name AS institution FROM items i
     JOIN accounts a ON a.item_id=i.item_id AND a.type='investment'
     LEFT JOIN holdings_status s ON s.item_id=i.item_id WHERE COALESCE(s.state,'consent') != 'ok'`,
  ).map((r) => ({ ...r }));
}

export function allocation(hs: Holding[]): Allocation[] {
  const m = new Map<string, number>();
  for (const h of hs) m.set(typeLabel(h.type), (m.get(typeLabel(h.type)) ?? 0) + h.value);
  return [...m].map(([label, amount]) => ({ label, amount })).filter((a) => a.amount > 0).sort((a, b) => b.amount - a.amount);
}

export function summarize(hs: Holding[]) {
  let cost = 0, value = 0;
  for (const h of hs) if (h.gain != null && h.cost_basis != null) { cost += h.cost_basis; value += h.value; }
  return { gain: cost > 0 ? value - cost : null, gainPct: cost > 0 ? (value - cost) / cost : null, covered: cost > 0 };
}
