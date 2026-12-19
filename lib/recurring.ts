import { all } from './db';
import { NON_SPEND } from './categories';
import { daysBetween, iso, today } from './format';

export interface Recurring {
  key: string; name: string; amount: number; every: number; freq: string;
  last: string; next: string; daysUntil: number; monthly: number; count: number; category: string; hidden: boolean;
}

const FREQ: { name: string; days: number; tol: number }[] = [
  { name: 'Weekly', days: 7, tol: 1 }, { name: 'Every 2 weeks', days: 14, tol: 2 }, { name: 'Monthly', days: 30.4, tol: 4 },
  { name: 'Quarterly', days: 91, tol: 8 }, { name: 'Yearly', days: 365, tol: 15 },
];
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const keyOf = (name: string) => name.toLowerCase().replace(/[0-9#*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

/** Spot charges that repeat on a steady cadence at a steady price. Pure heuristics over synced transactions; Plaid is not called. */
export function detectRecurring(includeHidden = false): Recurring[] {
  const since = iso(new Date(Date.now() - 400 * 86400000));
  const excl = NON_SPEND.map(() => '?').join(',');
  const rows = all<{ name: string; date: string; amount: number; cat: string }>(
    `SELECT COALESCE(t.merchant_name, t.name) name, t.date, t.amount, COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED') cat
     FROM transactions t JOIN accounts a ON a.account_id = t.account_id LEFT JOIN tx_overrides o ON o.transaction_id = t.transaction_id
     WHERE t.date >= ? AND t.amount > 0 AND t.pending = 0 AND a.type IN ('depository','credit') AND COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED') NOT IN (${excl})
     ORDER BY t.date`, since, ...NON_SPEND);
  const hidden = new Set(all<{ key: string }>('SELECT key FROM recurring_hidden').map((r) => r.key));
  const groups = new Map<string, typeof rows>();
  for (const r of rows) { const k = keyOf(r.name); if (k) groups.set(k, [...(groups.get(k) ?? []), r]); }

  const t = today();
  const out: Recurring[] = [];
  for (const [key, g] of groups) {
    if (g.length < 2) continue;
    // Several charges on one day (a split order) count once.
    const days = [...new Map(g.map((r) => [r.date, r])).values()];
    if (days.length < 2) continue;
    const gaps = days.slice(1).map((r, i) => daysBetween(days[i].date, r.date));
    const mid = median(gaps);
    const f = FREQ.find((x) => Math.abs(mid - x.days) <= x.tol);
    if (!f) continue;
    const fits = gaps.filter((x) => Math.abs(x - f.days) <= f.tol * 1.5).length / gaps.length;
    const needed = f.days >= 365 ? 2 : 3;
    if (days.length < needed || fits < 0.6) continue;
    const amt = median(days.map((r) => r.amount));
    const steady = days.filter((r) => Math.abs(r.amount - amt) <= Math.max(2, amt * 0.15)).length / days.length;
    if (steady < 0.7) continue;
    const last = days[days.length - 1].date;
    let next = iso(new Date(new Date(last + 'T12:00:00').getTime() + Math.round(f.days) * 86400000));
    if (daysBetween(last, t) > f.days * 1.6 + 5) continue; // lapsed
    while (next < t) next = iso(new Date(new Date(next + 'T12:00:00').getTime() + Math.round(f.days) * 86400000));
    out.push({
      key, name: days[days.length - 1].name, amount: Math.round(amt * 100) / 100, every: f.days, freq: f.name, last, next,
      daysUntil: daysBetween(t, next), monthly: Math.round(amt * (30.4 / f.days) * 100) / 100, count: days.length, category: days[days.length - 1].cat, hidden: hidden.has(key),
    });
  }
  return out.filter((r) => includeHidden || !r.hidden).sort((a, b) => a.daysUntil - b.daysUntil);
}
