export const usd = (n: number | null | undefined, opts: { cents?: boolean } = {}) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: opts.cents === false ? 0 : 2, minimumFractionDigits: opts.cents === false ? 0 : 2 });

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());

/** "2026-12-18" -> "Dec 18"; the year is added only when it is not the current one. */
export function shortDate(d: string): string {
  const [y, m, dd] = d.split('-').map(Number);
  const opts: Intl.DateTimeFormatOptions = y === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
  return new Date(y, m - 1, dd).toLocaleDateString('en-US', opts);
}

export function daysBetween(a: string, b: string): number {
  const d = (s: string) => { const [y, m, dd] = s.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
  return Math.round((d(b) - d(a)) / 86400000);
}

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export function monthBounds(key: string) {
  const [y, m] = key.split('-').map(Number);
  return { start: `${key}-01`, end: iso(new Date(y, m, 0)), days: new Date(y, m, 0).getDate() };
}
export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}
export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};
