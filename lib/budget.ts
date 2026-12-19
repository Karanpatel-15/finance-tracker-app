import { all } from './db';
import { NON_SPEND, categoryLabel } from './categories';
import { daysBetween, monthBounds, monthKey, today } from './format';

const EXCL = NON_SPEND.map(() => '?').join(',');
const CAT = `COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED')`;
const SPEND_FROM = `FROM transactions t
  JOIN accounts a ON a.account_id = t.account_id
  LEFT JOIN tx_overrides o ON o.transaction_id = t.transaction_id
  WHERE t.date >= ? AND t.date <= ? AND a.type IN ('depository','credit') AND ${CAT} NOT IN (${EXCL})`;

export function spendByCategory(month: string): Record<string, number> {
  const { start, end } = monthBounds(month);
  const rows = all<{ c: string; s: number }>(`SELECT ${CAT} c, SUM(t.amount) s ${SPEND_FROM} GROUP BY c`, start, end, ...NON_SPEND);
  return Object.fromEntries(rows.map((r) => [r.c, Number(r.s)]));
}

/** Fraction of the month elapsed (1 for past months, 0 for future ones). */
export function monthProgress(month: string): number {
  const { start, end, days } = monthBounds(month);
  const t = today();
  if (t > end) return 1;
  if (t < start) return 0;
  return (daysBetween(start, t) + 1) / days;
}

export type Pace = 'none' | 'good' | 'warn' | 'bad';
export interface BudgetLine {
  category: string; label: string; limit: number | null; spent: number;
  expected: number | null; // limit * month progress
  pace: Pace;
  pct: number | null;
}

export function paceOf(spent: number, limit: number | null, progress: number): Pace {
  if (limit == null || limit <= 0) return 'none';
  if (spent > limit) return 'bad';
  if (spent > limit * progress * 1.1 && progress < 1) return 'warn';
  return 'good';
}

export function budgetLines(month = monthKey()): BudgetLine[] {
  const spend = spendByCategory(month);
  const progress = monthProgress(month);
  const budgets = Object.fromEntries(all<{ category: string; monthly_limit: number }>('SELECT * FROM budgets').map((b) => [b.category, b.monthly_limit]));
  const cats = new Set([...Object.keys(spend), ...Object.keys(budgets)]);
  return [...cats]
    .map((category) => {
      const spent = Math.max(0, spend[category] ?? 0);
      const limit = budgets[category] ?? null;
      return {
        category, label: categoryLabel(category), limit, spent,
        expected: limit != null ? limit * progress : null,
        pace: paceOf(spent, limit, progress),
        pct: limit ? spent / limit : null,
      };
    })
    .sort((a, b) => (b.limit != null ? 1 : 0) - (a.limit != null ? 1 : 0) || b.spent - a.spent);
}

export function monthSummary(month = monthKey()) {
  const lines = budgetLines(month);
  const { days } = monthBounds(month);
  const progress = monthProgress(month);
  const totalSpent = lines.reduce((s, l) => s + l.spent, 0);
  const budgeted = lines.filter((l) => l.limit != null);
  const totalBudget = budgeted.reduce((s, l) => s + (l.limit ?? 0), 0);
  const budgetedSpent = budgeted.reduce((s, l) => s + l.spent, 0);
  const daysLeft = progress >= 1 ? 0 : days - Math.ceil(progress * days) + 1;
  return {
    month, lines, totalSpent, totalBudget, budgetedSpent, progress, days, daysLeft,
    safePerDay: daysLeft > 0 && totalBudget > 0 ? Math.max(0, totalBudget - budgetedSpent) / daysLeft : null,
  };
}

/** Cumulative spend by day of month, for the pace chart. */
export function dailyCumulative(month: string): { day: number; spent: number | null; budget: number }[] {
  const { start, end, days } = monthBounds(month);
  const rows = all<{ d: string; s: number }>(`SELECT t.date d, SUM(t.amount) s ${SPEND_FROM} GROUP BY t.date`, start, end, ...NON_SPEND);
  const byDay = new Map(rows.map((r) => [Number(r.d.slice(8)), Number(r.s)]));
  const budget = all<{ b: number }>('SELECT COALESCE(SUM(monthly_limit),0) b FROM budgets')[0]?.b ?? 0;
  const t = today();
  const lastDay = t > end ? days : t < start ? 0 : Number(t.slice(8));
  let cum = 0;
  return Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    cum += byDay.get(day) ?? 0;
    return { day, spent: day <= lastDay ? Math.round(cum * 100) / 100 : null, budget: Math.round((budget * day) / days) };
  });
}
