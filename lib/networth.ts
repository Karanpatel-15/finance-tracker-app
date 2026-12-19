import { all } from './db';

const LIABILITY_TYPES = ['credit', 'loan'];
export const isLiability = (type: string | null) => LIABILITY_TYPES.includes((type ?? '').toLowerCase());

export interface NetWorthPoint { date: string; netWorth: number }

/** Net worth per snapshot date. Each account's last known balance is carried forward so a missed day doesn't distort the total. */
export function netWorthSeries(): NetWorthPoint[] {
  const rows = all<{ account_id: string; type: string; date: string; current: number }>(
    `SELECT h.account_id, a.type, h.date, h.current FROM balance_history h JOIN accounts a ON a.account_id = h.account_id ORDER BY h.date`,
  );
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const latest = new Map<string, number>();
  const types = new Map<string, string>();
  let i = 0;
  return dates.map((date) => {
    while (i < rows.length && rows[i].date <= date) {
      latest.set(rows[i].account_id, rows[i].current);
      types.set(rows[i].account_id, rows[i].type);
      i++;
    }
    let total = 0;
    for (const [id, bal] of latest) total += isLiability(types.get(id) ?? null) ? -bal : bal;
    return { date, netWorth: Math.round(total * 100) / 100 };
  });
}

export function currentTotals() {
  const rows = all<{ type: string; balance_current: number | null }>('SELECT type, balance_current FROM accounts');
  let assets = 0, liabilities = 0;
  for (const r of rows) {
    const b = r.balance_current ?? 0;
    if (isLiability(r.type)) liabilities += b; else assets += b;
  }
  return { assets, liabilities, netWorth: assets - liabilities };
}
