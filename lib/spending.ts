import { all } from './db';
import { NON_SPEND, categoryLabel } from './categories';
import { iso } from './format';

export type Period = 'week' | 'month' | 'quarter' | 'year';
export const PERIODS: Period[] = ['week', 'month', 'quarter', 'year'];

export interface Range { start: string; end: string; label: string; short: string }

const d = (s: string) => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The calendar week (Mon to Sun), month, quarter or year containing `anchor`. */
export function rangeOf(p: Period, anchor: string): Range {
  const a = d(anchor);
  if (p === 'week') {
    const s = new Date(a); s.setDate(a.getDate() - ((a.getDay() + 6) % 7));
    const e = new Date(s); e.setDate(s.getDate() + 6);
    return { start: iso(s), end: iso(e), label: `${MON[s.getMonth()]} ${s.getDate()} to ${MON[e.getMonth()]} ${e.getDate()}`, short: `${MON[s.getMonth()]} ${s.getDate()}` };
  }
  if (p === 'month') {
    const s = new Date(a.getFullYear(), a.getMonth(), 1), e = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    return { start: iso(s), end: iso(e), label: s.toLocaleString('en-US', { month: 'long' }), short: MON[s.getMonth()] };
  }
  if (p === 'quarter') {
    const q = Math.floor(a.getMonth() / 3);
    const s = new Date(a.getFullYear(), q * 3, 1), e = new Date(a.getFullYear(), q * 3 + 3, 0);
    return { start: iso(s), end: iso(e), label: `Q${q + 1} ${a.getFullYear()}`, short: `Q${q + 1}` };
  }
  const s = new Date(a.getFullYear(), 0, 1), e = new Date(a.getFullYear(), 11, 31);
  return { start: iso(s), end: iso(e), label: String(a.getFullYear()), short: String(a.getFullYear()) };
}

/** The period `n` steps before the one containing `anchor` (n may be negative). */
export function shiftRange(p: Period, anchor: string, n: number): Range {
  const a = d(anchor);
  if (p === 'week') a.setDate(a.getDate() + 7 * n);
  else if (p === 'month') a.setMonth(a.getMonth() + n, 1);
  else if (p === 'quarter') a.setMonth(a.getMonth() + 3 * n, 1);
  else a.setFullYear(a.getFullYear() + n, 0, 1);
  return rangeOf(p, iso(a));
}

const EXCL = NON_SPEND.map(() => '?').join(',');
const CAT = `COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED')`;
const BASE = `FROM transactions t JOIN accounts a ON a.account_id = t.account_id LEFT JOIN tx_overrides o ON o.transaction_id = t.transaction_id
  WHERE t.date >= ? AND t.date <= ? AND a.type IN ('depository','credit')`;

export function spendByCategoryIn(start: string, end: string) {
  const rows = all<{ c: string; s: number; n: number }>(`SELECT ${CAT} c, SUM(t.amount) s, COUNT(*) n ${BASE} AND ${CAT} NOT IN (${EXCL}) GROUP BY c`, start, end, ...NON_SPEND);
  return rows.map((r) => ({ category: r.c, label: categoryLabel(r.c), amount: Math.max(0, Number(r.s)), count: r.n })).filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);
}

export function incomeIn(start: string, end: string): number {
  const r = all<{ s: number | null }>(`SELECT SUM(-t.amount) s ${BASE} AND ${CAT} = 'INCOME'`, start, end)[0];
  return Math.max(0, Number(r?.s ?? 0));
}

export function totalsIn(start: string, end: string) {
  const spend = spendByCategoryIn(start, end).reduce((s, r) => s + r.amount, 0);
  return { spend, income: incomeIn(start, end) };
}

/** Income and spend for the last `count` periods ending with the one that contains `anchor`. */
export function history(p: Period, anchor: string, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const r = shiftRange(p, anchor, i - (count - 1));
    return { ...r, ...totalsIn(r.start, r.end) };
  });
}
