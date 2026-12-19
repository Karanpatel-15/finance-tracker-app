import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { all, get } from './db';
import { daysBetween, iso, today } from './format';

export type Reset = 'monthly' | 'quarterly' | 'semiannual' | 'calendar_year' | 'anniversary' | 'once';
export type BenefitType = 'credit' | 'perk' | 'earning' | 'welcome_bonus';

export interface Benefit {
  id: string;
  name: string;
  type?: BenefitType; // default 'credit'
  amount?: number; // face value in USD (credit/perk). Perks: approximate retail value.
  realistic_value?: number; // what it is actually worth to you
  reset?: Reset; // default 'calendar_year'
  period?: string; // legacy alias: monthly | quarterly | semiannual | annual
  merchant_patterns?: string[]; // case-insensitive substrings of merchant/transaction name
  categories?: string[]; // Plaid personal_finance_category.detailed or primary values
  requires_enrollment?: boolean;
  multiplier?: number; // earning: points/miles per $1, or percent when reward_unit is 'cashback'
  reward_unit?: 'points' | 'miles' | 'cashback';
  spend_required?: number; // welcome bonus
  spend_window_days?: number; // welcome bonus, counted from the card's open date
  bonus_value?: number; // welcome bonus value in USD
  notes?: string;
}
export interface CardFile {
  card_key: string;
  name: string;
  issuer?: string;
  match_names: string[]; // substrings of the Plaid account name used to auto-assign this file
  annual_fee?: number;
  last_verified?: string; // YYYY-MM-DD, set by you after checking the issuer's page
  notes?: string;
  source?: string;
  benefits: Benefit[];
}

const DIR = join(process.cwd(), 'data', 'benefits');

export function loadCards(): CardFile[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .flatMap((f) => {
      try { return [JSON.parse(readFileSync(join(DIR, f), 'utf8')) as CardFile]; }
      catch { console.error('Invalid benefits file', f); return []; }
    });
}

const resetOf = (b: Benefit): Reset => {
  if (b.reset) return b.reset;
  if (b.period === 'annual') return 'calendar_year';
  return (b.period as Reset) ?? 'calendar_year';
};

export interface Bounds { start: string; end: string; key: string }

/** Period containing `now` for a reset rule. Returns null when an anniversary rule has no open date. */
export function periodBounds(reset: Reset, now = new Date(), openedOn?: string | null): Bounds | null {
  const y = now.getFullYear(), m = now.getMonth();
  const mk = (s: Date, e: Date, key: string): Bounds => ({ start: iso(s), end: iso(e), key });
  switch (reset) {
    case 'monthly': return mk(new Date(y, m, 1), new Date(y, m + 1, 0), `${y}-${String(m + 1).padStart(2, '0')}`);
    case 'quarterly': { const q = Math.floor(m / 3); return mk(new Date(y, q * 3, 1), new Date(y, q * 3 + 3, 0), `${y}-Q${q + 1}`); }
    case 'semiannual': { const h = m < 6 ? 0 : 1; return mk(new Date(y, h * 6, 1), new Date(y, h * 6 + 6, 0), `${y}-H${h + 1}`); }
    case 'calendar_year': return mk(new Date(y, 0, 1), new Date(y, 11, 31), `${y}`);
    case 'once': return { start: '1900-01-01', end: '9999-12-31', key: 'once' };
    case 'anniversary': {
      if (!openedOn) return null;
      const [, om, od] = openedOn.split('-').map(Number);
      let start = new Date(y, om - 1, od);
      if (start > now) start = new Date(y - 1, om - 1, od);
      const next = new Date(start.getFullYear() + 1, om - 1, od);
      return mk(start, new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1), iso(start));
    }
  }
}

/** All periods of a reset rule that start in the current calendar year (anniversary: the current cycle only). */
function periodsThisYear(reset: Reset, now: Date, openedOn?: string | null): Bounds[] {
  if (reset === 'anniversary' || reset === 'once' || reset === 'calendar_year') {
    const b = periodBounds(reset, now, openedOn);
    return b ? [b] : [];
  }
  const step = reset === 'monthly' ? 1 : reset === 'quarterly' ? 3 : 6;
  const out: Bounds[] = [];
  for (let m = 0; m <= now.getMonth(); m += step) {
    const b = periodBounds(reset, new Date(now.getFullYear(), m, 1), openedOn);
    if (b) out.push(b);
  }
  return out;
}

export interface Txn { transaction_id: string; date: string; name: string | null; merchant_name: string | null; amount: number; pfc_detailed: string | null; pfc_primary: string | null }

export function txnMatches(t: Txn, b: Benefit): boolean {
  const hay = `${t.merchant_name ?? ''} ${t.name ?? ''}`.toLowerCase();
  const cats = b.categories ?? [];
  return (b.merchant_patterns ?? []).some((p) => hay.includes(p.toLowerCase())) ||
    (cats.length > 0 && ((!!t.pfc_detailed && cats.includes(t.pfc_detailed)) || (!!t.pfc_primary && cats.includes(t.pfc_primary))));
}

function matched(accountId: string, b: Benefit, start: string, end: string) {
  const txns = all<Txn>(
    'SELECT transaction_id,date,name,merchant_name,amount,pfc_detailed,pfc_primary FROM transactions WHERE account_id = ? AND date >= ? AND date <= ? ORDER BY date DESC',
    accountId, start, end,
  );
  return txns.filter((t) => txnMatches(t, b));
}

function override(cardKey: string, benefitId: string, periodKey: string): number | null {
  return get<{ used_amount: number }>(
    'SELECT used_amount FROM benefit_overrides WHERE card_key = ? AND benefit_id = ? AND period_key = ?', cardKey, benefitId, periodKey,
  )?.used_amount ?? null;
}

export interface Candidate {
  id: string; date: string; name: string; amount: number;
  kind: 'purchase' | 'credit' | 'refund';
  suggested: boolean; // we think it belongs to this benefit
  included: boolean;  // suggested, unless you decided otherwise
}

const CREDIT_WORDS = /credit|reimburs|rebate/i;
const NOT_A_CREDIT = /payment|thank you|autopay|refund of/i;

/** Every transaction on the card in the benefit's period, flagged as suggested and/or included. */
export function benefitCandidates(card: CardFile, accountId: string, b: Benefit, bounds: Bounds): Candidate[] {
  const face = b.amount ?? 0;
  const txns = all<Txn>(
    'SELECT transaction_id,date,name,merchant_name,amount,pfc_detailed,pfc_primary FROM transactions WHERE account_id = ? AND date >= ? AND date <= ? ORDER BY date DESC LIMIT 400',
    accountId, bounds.start, bounds.end,
  );
  const decisions = new Map(
    all<{ transaction_id: string; included: number }>(
      'SELECT transaction_id, included FROM benefit_links WHERE card_key = ? AND benefit_id = ? AND period_key = ?', card.card_key, b.id, bounds.key,
    ).map((r) => [r.transaction_id, r.included === 1]),
  );
  const usable = txns.filter((t) => !NOT_A_CREDIT.test(t.name ?? '') && !['TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS'].includes(t.pfc_primary ?? ''));
  // A negative amount that exactly mirrors an earlier purchase (same merchant) is a refund, not a statement credit.
  const unpaired = new Map<string, number>();
  for (const t of usable) if (t.amount > 0) { const k = `${(t.merchant_name ?? t.name ?? '').toLowerCase()}|${t.amount.toFixed(2)}`; unpaired.set(k, (unpaired.get(k) ?? 0) + 1); }
  const refundIds = new Set<string>();
  for (const t of usable) {
    if (t.amount >= 0) continue;
    const k = `${(t.merchant_name ?? t.name ?? '').toLowerCase()}|${(-t.amount).toFixed(2)}`;
    if ((unpaired.get(k) ?? 0) > 0) { unpaired.set(k, unpaired.get(k)! - 1); refundIds.add(t.transaction_id); }
  }
  return usable.map((t) => {
    const name = t.merchant_name ?? t.name ?? '';
    const hit = txnMatches(t, b);
    const kind: Candidate['kind'] = t.amount > 0 ? 'purchase' : refundIds.has(t.transaction_id) ? 'refund' : 'credit';
    // A credit posts as a negative amount: suggest it when it names the merchant, or looks like a statement credit no bigger than the benefit.
    const suggested = kind === 'purchase' || kind === 'refund'
      ? hit
      : hit || (CREDIT_WORDS.test(`${t.name ?? ''}`) && !NOT_A_CREDIT.test(`${t.name ?? ''}`) && face > 0 && -t.amount <= face * 1.01 && txnMatchesLoosely(t, b));
    return { id: t.transaction_id, date: t.date, name, amount: t.amount, kind, suggested, included: decisions.get(t.transaction_id) ?? suggested };
  });
}

/** A generic "statement credit" line only counts when the benefit has no merchant to anchor on, or the line mentions it. */
function txnMatchesLoosely(t: Txn, b: Benefit): boolean {
  const pats = b.merchant_patterns ?? [];
  if (pats.length === 0) return true;
  return txnMatches(t, b);
}

/** What the included transactions add up to: a posted credit wins, otherwise purchases net of refunds. */
export function usedFrom(items: { included: boolean; amount: number; kind?: string }[], face: number) {
  const inc = items.filter((i) => i.included);
  const credits = inc.filter((i) => i.amount < 0 && i.kind !== 'refund');
  const spend = inc.filter((i) => i.amount > 0 || i.kind === 'refund').reduce((s, i) => s + i.amount, 0);
  const credit = -credits.reduce((s, i) => s + i.amount, 0);
  const used = credit > 0 ? Math.min(face, credit) : Math.min(face, Math.max(0, spend));
  return { spend: Math.max(0, spend), credit, used, creditPosted: credit > 0 };
}

/** Used amount for one period: a manual override wins, otherwise the included transactions. */
function usedFor(card: CardFile, accountId: string, b: Benefit, bounds: Bounds) {
  const face = b.amount ?? 0;
  const ov = override(card.card_key, b.id, bounds.key);
  const items = benefitCandidates(card, accountId, b, bounds);
  const inc = items.filter((i) => i.included);
  const matches = inc.map((i) => ({ date: i.date, name: i.name, amount: i.amount }));
  if (ov != null) return { used: face > 0 ? Math.min(face, ov) : ov > 0 ? 1 : 0, manual: true, matches };
  const { used } = usedFrom(items, face);
  return { used: face > 0 ? used : inc.length > 0 ? 1 : 0, manual: false, matches };
}

export interface BenefitStatus extends Benefit {
  type: BenefitType;
  reset: Reset;
  face: number;
  used: number;
  remaining: number;
  period_key: string;
  period_start: string;
  period_end: string;
  days_left: number | null;
  manual: boolean;
  needs_open_date: boolean;
  matches: { date: string; name: string; amount: number }[];
  progress?: { spent: number; required: number; days_left: number | null; done: boolean };
  points?: number; // earning: estimated points this calendar year
  strip?: PeriodCell[]; // monthly / quarterly / semiannual: every period of this year
}

export interface PeriodCell {
  key: string; label: string; start: string; end: string;
  used: number; face: number; manual: boolean;
  state: 'full' | 'partial' | 'empty';
  when: 'past' | 'current' | 'future';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Every period of a recurring benefit in the current calendar year, with how much of each has been used. */
function stripFor(card: CardFile, accountId: string, b: Benefit, reset: Reset, face: number, now: Date): PeriodCell[] | undefined {
  if (reset !== 'monthly' && reset !== 'quarterly' && reset !== 'semiannual') return undefined;
  const step = reset === 'monthly' ? 1 : reset === 'quarterly' ? 3 : 6;
  const t = iso(now);
  const cells: PeriodCell[] = [];
  for (let m = 0; m < 12; m += step) {
    const bounds = periodBounds(reset, new Date(now.getFullYear(), m, 1))!;
    const u = usedFor(card, accountId, b, bounds);
    const label = reset === 'monthly' ? MONTHS[m] : reset === 'quarterly' ? `Q${m / 3 + 1}` : `${MONTHS[m]} to ${MONTHS[m + 5]}`;
    const full = face > 0 ? u.used >= face : u.used > 0;
    cells.push({
      key: bounds.key, label, start: bounds.start, end: bounds.end, used: u.used, face, manual: u.manual,
      state: full ? 'full' : u.used > 0 ? 'partial' : 'empty',
      when: bounds.end < t ? 'past' : bounds.start > t ? 'future' : 'current',
    });
  }
  return cells;
}

export function benefitStatuses(card: CardFile, accountId: string, openedOn: string | null, now = new Date()): BenefitStatus[] {
  return card.benefits.map((b) => {
    const type = b.type ?? 'credit';
    const reset = resetOf(b);
    const face = b.amount ?? 0;
    const base = { ...b, type, reset, face, matches: [] as BenefitStatus['matches'], needs_open_date: false, manual: false, used: 0, remaining: face, period_key: '', period_start: '', period_end: '', days_left: null as number | null };

    if (type === 'earning') {
      const start = `${now.getFullYear()}-01-01`;
      const everything = !(b.merchant_patterns?.length) && !(b.categories?.length);
      // A catch-all rate ("1x on everything else") excludes spend that a more specific rate already covers.
      const specific = card.benefits.filter((o) => o !== b && (o.type ?? 'credit') === 'earning' && (o.merchant_patterns?.length || o.categories?.length));
      const m = everything
        ? all<Txn>('SELECT transaction_id,date,name,merchant_name,amount,pfc_detailed,pfc_primary FROM transactions WHERE account_id = ? AND date >= ? AND date <= ? AND amount > 0 ORDER BY date DESC', accountId, start, iso(now))
            .filter((t) => !specific.some((o) => txnMatches(t, o)))
        : matched(accountId, b, start, iso(now));
      const spend = m.reduce((s, t) => s + Math.max(0, t.amount), 0);
      const rate = b.multiplier ?? 1;
      return { ...base, points: b.reward_unit === 'cashback' ? Math.round(spend * rate) / 100 : Math.round(spend * rate), used: spend, remaining: 0, matches: m.slice(0, 3).map((t) => ({ date: t.date, name: t.merchant_name ?? t.name ?? '', amount: t.amount })) };
    }
    if (type === 'welcome_bonus') {
      if (!openedOn) return { ...base, needs_open_date: true };
      const end = iso(new Date(new Date(openedOn + 'T00:00:00').getTime() + (b.spend_window_days ?? 90) * 86400000));
      const spent = all<{ s: number }>('SELECT COALESCE(SUM(amount),0) s FROM transactions WHERE account_id = ? AND date >= ? AND date <= ? AND amount > 0', accountId, openedOn, end)[0].s;
      const required = b.spend_required ?? 0;
      const dl = daysBetween(today(), end);
      return { ...base, used: spent, face: b.bonus_value ?? 0, remaining: Math.max(0, required - spent), period_start: openedOn, period_end: end, days_left: dl, progress: { spent, required, days_left: dl, done: spent >= required } };
    }
    const bounds = periodBounds(reset, now, openedOn);
    if (!bounds) return { ...base, needs_open_date: true };
    const u = usedFor(card, accountId, b, bounds);
    return {
      ...base, used: u.used, remaining: face > 0 ? Math.max(0, face - u.used) : u.used > 0 ? 0 : 1, manual: u.manual,
      period_key: bounds.key, period_start: bounds.start, period_end: bounds.end,
      days_left: reset === 'once' ? null : daysBetween(today(), bounds.end),
      matches: u.matches,
      strip: stripFor(card, accountId, b, reset, face, now),
    };
  });
}

/** Value captured so far this calendar year across credits and perks, and what was available. */
export function yearToDate(card: CardFile, accountId: string, openedOn: string | null, now = new Date()) {
  let captured = 0, available = 0;
  for (const b of card.benefits) {
    const type = b.type ?? 'credit';
    if (type !== 'credit' && type !== 'perk') continue;
    for (const bounds of periodsThisYear(resetOf(b), now, openedOn)) {
      available += b.amount ?? 0;
      captured += usedFor(card, accountId, b, bounds).used;
    }
  }
  return { captured, available };
}

export interface CardView {
  account: { account_id: string; name: string; official_name: string | null; mask: string | null; card_key: string | null; institution_name: string | null; balance_current: number | null; credit_limit: number | null };
  opened_on: string | null;
  file?: CardFile;
  statuses: BenefitStatus[];
  ytd: { captured: number; available: number };
  stale: boolean; // benefits file not verified in over a year
  files: CardFile[];
}

export function cardViews(): CardView[] {
  const files = loadCards();
  const accounts = all<CardView['account'] & { opened_on: string | null }>(
    `SELECT a.account_id,a.name,a.official_name,a.mask,a.card_key,a.balance_current,a.credit_limit,i.institution_name,s.opened_on
     FROM accounts a JOIN items i ON i.item_id=a.item_id LEFT JOIN card_settings s ON s.account_id=a.account_id WHERE a.type='credit' ORDER BY a.name`,
  );
  return accounts.map((a) => {
    const hay = `${a.name} ${a.official_name ?? ''}`.toLowerCase();
    const file =
      files.find((f) => f.card_key === a.card_key) ??
      (a.card_key === null ? files.find((f) => f.match_names.some((n) => hay.includes(n.toLowerCase()))) : undefined);
    const statuses = file ? benefitStatuses(file, a.account_id, a.opened_on) : [];
    return {
      // Plaid often names cards "CREDIT CARD" or the cardholder; the benefits file has the real product name.
      account: file ? { ...a, name: file.name } : a, opened_on: a.opened_on, file, statuses,
      ytd: file ? yearToDate(file, a.account_id, a.opened_on) : { captured: 0, available: 0 },
      stale: !!file && (!file.last_verified || daysBetween(file.last_verified, today()) > 365),
      files,
    };
  });
}

/** Unused credits and perks that reset soonest, across all cards. */
export function expiringBenefits(views: CardView[], withinDays = 60) {
  return views
    .flatMap((v) => v.statuses.filter((s) => (s.type === 'credit' || s.type === 'perk') && s.remaining > 0 && s.days_left != null && s.days_left <= withinDays && s.reset !== 'once')
      .map((s) => ({ card: v.account, cardKey: v.file!.card_key, s })))
    .sort((a, b) => (a.s.days_left ?? 0) - (b.s.days_left ?? 0));
}
