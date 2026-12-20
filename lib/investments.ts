import { all } from './db';

export interface InvAccount {
  account_id: string; item_id: string; institution: string | null; name: string; mask: string | null; subtype: string | null; balance: number;
}
export interface Holding {
  account_id: string; account_name: string; security_id: string; name: string; ticker: string | null; type: string; is_cash: boolean;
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
  return all<{ account_id: string; account_name: string; security_id: string; name: string | null; ticker: string | null; security_type: string | null; is_cash: number; quantity: number; price: number | null; value: number; cost_basis: number | null }>(
    `SELECT h.account_id, a.name AS account_name, h.security_id, h.name, h.ticker, h.security_type, h.is_cash, h.quantity, h.price, h.value, h.cost_basis
     FROM holdings h JOIN accounts a ON a.account_id=h.account_id ORDER BY h.value DESC`,
  ).map((h) => ({
    account_id: h.account_id, account_name: h.account_name, security_id: h.security_id, name: h.name ?? h.ticker ?? 'Unknown security', ticker: h.ticker,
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

export type ActivityKind = 'buy' | 'sell' | 'income' | 'contribution' | 'withdrawal' | 'transfer' | 'fee' | 'other';
export interface Activity {
  id: string; account_id: string; account_name: string; security_id: string | null; date: string; name: string; ticker: string | null; kind: ActivityKind;
  quantity: number | null; price: number | null; amount: number; fees: number | null;
}
export const KIND_LABEL: Record<ActivityKind, string> = {
  buy: 'Buy', sell: 'Sell', income: 'Dividend / interest', contribution: 'Contribution', withdrawal: 'Withdrawal', transfer: 'Transfer between accounts', fee: 'Fee', other: 'Other',
};

/** Collapse Plaid's type/subtype pairs into the handful of kinds the UI cares about. */
export function activityKind(type: string | null, subtype: string | null, name?: string | null): ActivityKind {
  const t = (type ?? '').toLowerCase(), s = (subtype ?? '').toLowerCase();
  // Money moving between a person's own accounts shows up on both sides, e.g. a 401(k) contribution routed into BrokerageLink. Don't count it as new money.
  if (/transferred (from|to)/i.test(name ?? '') || /^\S.* - contribution$/i.test(name ?? '') && /brokeragelink/i.test(name ?? '')) return 'transfer';
  if (/dividend|interest|capital gain/.test(s)) return 'income';
  if (t === 'fee' || /fee|tax/.test(s)) return 'fee';
  if (/contribution|deposit/.test(s)) return 'contribution';
  if (/withdrawal|distribution/.test(s)) return 'withdrawal';
  if (t === 'buy') return 'buy';
  if (t === 'sell') return 'sell';
  return 'other';
}

export function activity(opts: { accountId?: string; securityId?: string; kind?: ActivityKind; limit?: number } = {}): Activity[] {
  const where: string[] = [], args: (string | number)[] = [];
  if (opts.accountId) { where.push('t.account_id = ?'); args.push(opts.accountId); }
  if (opts.securityId) { where.push('t.security_id = ?'); args.push(opts.securityId); }
  const rows = all<{ id: string; account_id: string; account_name: string; security_id: string | null; date: string; name: string | null; ticker: string | null; security_name: string | null; type: string | null; subtype: string | null; quantity: number | null; price: number | null; amount: number; fees: number | null }>(
    `SELECT t.investment_transaction_id AS id, t.account_id, a.name AS account_name, t.security_id, t.date, t.name, t.ticker, t.security_name, t.type, t.subtype, t.quantity, t.price, t.amount, t.fees
     FROM inv_transactions t JOIN accounts a ON a.account_id=t.account_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.date DESC, t.rowid DESC`,
    ...args,
  ).map((r) => ({
    id: r.id, account_id: r.account_id, account_name: r.account_name, security_id: r.security_id, date: r.date, name: r.name ?? r.security_name ?? r.ticker ?? 'Transaction',
    ticker: r.ticker, kind: activityKind(r.type, r.subtype, r.name), quantity: r.quantity, price: r.price, amount: r.amount, fees: r.fees,
  }));
  const filtered = opts.kind ? rows.filter((r) => r.kind === opts.kind) : rows;
  return opts.limit ? filtered.slice(0, opts.limit) : filtered;
}

/** Year-to-date and trailing-12-month cash flows, using absolute amounts so the sign convention of each institution doesn't matter. */
export function flowSummary(rows: Activity[], now = new Date()) {
  const y = String(now.getFullYear());
  const cut = new Date(now.getTime() - 365 * 86400000).toISOString().slice(0, 10);
  const sum = (kind: ActivityKind, pred: (d: string) => boolean) => rows.filter((r) => r.kind === kind && pred(r.date)).reduce((s, r) => s + Math.abs(r.amount), 0);
  const ytd = (d: string) => d.startsWith(y), ttm = (d: string) => d >= cut;
  return {
    contributionsYtd: sum('contribution', ytd), incomeYtd: sum('income', ytd), feesYtd: sum('fee', ytd),
    contributions12m: sum('contribution', ttm), income12m: sum('income', ttm),
  };
}

/** Monthly contributions and dividend/interest income for the last `months` months, oldest first. */
export function monthlyFlows(rows: Activity[], months = 12, now = new Date()) {
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
  const m = new Map(keys.map((k) => [k, { month: k, contributions: 0, income: 0 }]));
  for (const r of rows) {
    const b = m.get(r.date.slice(0, 7));
    if (!b) continue;
    if (r.kind === 'contribution') b.contributions += Math.abs(r.amount);
    else if (r.kind === 'income') b.income += Math.abs(r.amount);
  }
  return [...m.values()];
}

/** Total investment balance per snapshot date, carrying each account's last balance forward. Optionally one account only. */
export function balanceHistory(accountId?: string): { date: string; value: number }[] {
  const rows = all<{ account_id: string; date: string; current: number }>(
    `SELECT b.account_id, b.date, b.current FROM balance_history b JOIN accounts a ON a.account_id=b.account_id
     WHERE a.type='investment' ${accountId ? 'AND b.account_id = ?' : ''} ORDER BY b.date`,
    ...(accountId ? [accountId] : []),
  );
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const last = new Map<string, number>();
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  return dates.map((date) => {
    for (const r of byDate.get(date) ?? []) last.set(r.account_id, r.current);
    return { date, value: [...last.values()].reduce((s, v) => s + v, 0) };
  });
}

export interface Position {
  security_id: string; name: string; ticker: string | null; type: string; is_cash: boolean;
  quantity: number; price: number | null; value: number; costBasis: number | null; gain: number | null; gainPct: number | null;
  accounts: { account_id: string; account_name: string; quantity: number; value: number }[];
}

/** The same security held in several accounts (GOOG in four of them, say) becomes one line. */
export function positions(hs: Holding[]): Position[] {
  const m = new Map<string, Position & { _cost: number; _gain: number }>();
  for (const h of hs) {
    let p = m.get(h.security_id);
    if (!p) { p = { security_id: h.security_id, name: h.name, ticker: h.ticker, type: h.type, is_cash: h.is_cash, quantity: 0, price: h.price, value: 0, costBasis: null, gain: null, gainPct: null, accounts: [], _cost: 0, _gain: 0 }; m.set(h.security_id, p); }
    p.quantity += h.quantity; p.value += h.value;
    p.accounts.push({ account_id: h.account_id, account_name: h.account_name, quantity: h.quantity, value: h.value });
    if (h.cost_basis != null && h.cost_basis > 0) { p._cost += h.cost_basis; p._gain += h.value - h.cost_basis; }
  }
  return [...m.values()].map(({ _cost, _gain, ...p }) => ({ ...p, costBasis: _cost > 0 ? _cost : null, gain: _cost > 0 ? _gain : null, gainPct: _cost > 0 ? _gain / _cost : null })).sort((a, b) => b.value - a.value);
}

export function investmentAccount(id: string): InvAccount | null {
  return investmentAccounts().find((a) => a.account_id === id) ?? null;
}

/** Value of one security per snapshot date (all accounts, or one). Only exists from the first sync after this was added. */
export function securityHistory(securityId: string): { date: string; value: number }[] {
  return all<{ date: string; value: number }>(`SELECT date, SUM(value) AS value FROM holdings_history WHERE security_id = ? GROUP BY date ORDER BY date`, securityId).map((r) => ({ ...r }));
}

/** Change between the last two snapshots, for "since last sync" figures. */
export function lastChange(points: { date: string; value: number }[]) {
  if (points.length < 2) return null;
  const a = points[points.length - 2], b = points[points.length - 1];
  return { amount: b.value - a.value, pct: a.value > 0 ? (b.value - a.value) / a.value : null, since: a.date };
}

/** What a security has paid and cost you, from the transactions we have. */
export function securityStats(rows: Activity[]) {
  let bought = 0, boughtQty = 0, sold = 0, soldQty = 0, income = 0, buys = 0, sells = 0, dividends = 0;
  for (const r of rows) {
    const amt = Math.abs(r.amount);
    if (r.kind === 'buy') { bought += amt; boughtQty += Math.abs(r.quantity ?? 0); buys++; }
    else if (r.kind === 'sell') { sold += amt; soldQty += Math.abs(r.quantity ?? 0); sells++; }
    else if (r.kind === 'income') { income += amt; dividends++; }
  }
  return { bought, boughtQty, avgBuy: boughtQty > 0 ? bought / boughtQty : null, sold, soldQty, income, buys, sells, dividends };
}

/** How far back imported investment activity goes. Plaid backfills history in the background, so this can lag well behind what the brokerage has. */
export function activityCoverage(): { count: number; oldest: string | null } {
  const r = all<{ n: number; oldest: string | null }>('SELECT COUNT(*) AS n, MIN(date) AS oldest FROM inv_transactions')[0];
  return { count: r?.n ?? 0, oldest: r?.oldest ?? null };
}
