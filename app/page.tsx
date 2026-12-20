import Link from 'next/link';
import { AlertTriangle, ChevronRight, ClipboardCheck } from 'lucide-react';
import { all } from '@/lib/db';
import { monthSummary, dailyCumulative } from '@/lib/budget';
import { cardViews, expiringBenefits } from '@/lib/benefits';
import { liabilities } from '@/lib/liabilities';
import { currentTotals, netWorthSeries } from '@/lib/networth';
import { detectRecurring } from '@/lib/recurring';
import { totalsIn } from '@/lib/spending';
import { daysBetween, iso, monthKey, shortDate, today, usd } from '@/lib/format';
import { PaceBar } from '@/components/pace-bar';
import { PaceChart, NetWorthArea } from '@/components/charts';
import { BenefitRow } from '@/components/benefit-row';
import { ConnectButton } from '@/components/connect-button';
import { SyncButton } from '@/components/sync-button';
import { MerchantAvatar } from '@/components/merchant-avatar';
import { Body, EmptyState, PageHeader, SectionLabel } from '@/components/page-header';

export const dynamic = 'force-dynamic';

const CARD = 'w-[88%] shrink-0 snap-center rounded-3xl bg-card p-5 shadow-sm sm:w-[calc(50%-0.375rem)] lg:w-auto';

export default function Home() {
  const now = new Date();
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const items = all<{ item_id: string; status: string; last_synced_at: string | null }>('SELECT item_id,status,last_synced_at FROM items');
  if (items.length === 0) {
    return (
      <>
        <PageHeader title={dateLabel} actions={<ConnectButton label="Add your first account" variant="outline" />} />
        <Body><EmptyState title="Connect an account to get started">In Sandbox, pick any bank and sign in with <code>user_good</code> / <code>pass_good</code>. Spending, recurring charges and card benefits appear here.</EmptyState></Body>
      </>
    );
  }

  const month = monthKey();
  const sum = monthSummary(month);
  const series = dailyCumulative(month);
  const views = cardViews();
  const cardNames = new Map(views.map((v) => [v.account.account_id, `${v.account.name}${v.account.mask ? ` ••${v.account.mask}` : ''}`]));
  const expiring = expiringBenefits(views, 60).slice(0, 4);
  const liab = liabilities();
  const totals = currentTotals();
  const nw = netWorthSeries();
  const t = today();
  const attention = sum.lines.filter((l) => l.pace === 'bad' || l.pace === 'warn').slice(0, 3);
  const dues = views
    .map((v) => ({ v, l: liab[v.account.account_id] }))
    .filter((x) => x.l?.next_payment_due_date && daysBetween(t, x.l.next_payment_due_date!) <= 30)
    .sort((a, b) => a.l!.next_payment_due_date!.localeCompare(b.l!.next_payment_due_date!));
  const reconnect = items.filter((i) => i.status === 'login_required');
  const last = items.map((i) => i.last_synced_at).filter(Boolean).sort().at(-1);
  const stale = !last || Date.now() - new Date(last.replace(' ', 'T') + 'Z').getTime() > 6 * 3600 * 1000;
  const recent = all<{ date: string; name: string; amount: number; account: string; account_id: string }>(
    `SELECT t.date, COALESCE(t.merchant_name,t.name) name, t.amount, a.name account, a.account_id FROM transactions t JOIN accounts a ON a.account_id=t.account_id ORDER BY t.date DESC LIMIT 5`,
  );
  const toReview = all<{ n: number }>(
    `SELECT COUNT(*) n FROM transactions t LEFT JOIN tx_overrides o ON o.transaction_id = t.transaction_id
     WHERE t.date >= ? AND t.amount > 0 AND COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED') = 'UNCATEGORIZED'`, iso(new Date(Date.now() - 30 * 86400000)),
  )[0].n;
  const recurring = detectRecurring().filter((r) => r.daysUntil <= 14).slice(0, 4);

  const dayOfMonth = Number(t.slice(8));
  const prevStart = `${monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))}-01`;
  const prevSameDay = iso(new Date(now.getFullYear(), now.getMonth() - 1, dayOfMonth));
  const prev = totalsIn(prevStart, prevSameDay).spend;
  const diff = sum.totalSpent - prev;

  return (
    <>
      <PageHeader title={dateLabel} actions={<><SyncButton stale={stale} /><ConnectButton variant="outline" label="Add account" /></>}>
        {toReview > 0 && (
          <Link href="/transactions?category=UNCATEGORIZED" className="mt-4 flex items-center gap-3 rounded-2xl bg-black/25 px-4 py-3 transition-colors active:bg-black/35">
            <ClipboardCheck className="size-8 shrink-0" />
            <span className="min-w-0 flex-1"><span className="block font-semibold">Review transactions</span><span className="block text-sm text-white">{toReview} uncategorized in the last 30 days</span></span>
            <ChevronRight className="size-5" />
          </Link>
        )}
      </PageHeader>

      <Body>
        {reconnect.length > 0 && (
          <Link href="/accounts" className="flex items-center gap-2 rounded-2xl bg-amber-200 px-4 py-3 text-sm font-medium text-amber-950">
            <AlertTriangle className="size-4" /> {reconnect.length === 1 ? 'An account requires attention' : `${reconnect.length} accounts require attention`}<ChevronRight className="ml-auto size-4" />
          </Link>
        )}

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0" tabIndex={0} aria-label="Summary cards">
          <section className={CARD}>
            <div className="text-sm text-muted-foreground">Current spend this month</div>
            <div className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{usd(sum.totalSpent, { cents: false })}</div>
            <div className="mt-3"><PaceChart data={series} /></div>
            <Link href="/spending" className="-mx-5 -mb-5 mt-3 flex items-center gap-3 border-t px-5 py-4 text-sm font-medium">
              <span className="min-w-0 flex-1">{prev > 0 ? `${usd(Math.abs(diff), { cents: false })} ${diff > 0 ? 'more' : 'less'} than last month so far` : 'See spending breakdown'}</span><ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          </section>

          <section className={CARD}>
            <div className="text-sm text-muted-foreground">Net worth</div>
            <div className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{usd(totals.netWorth, { cents: false })}</div>
            <div className="text-xs text-muted-foreground">{usd(totals.assets, { cents: false })} assets · {usd(totals.liabilities, { cents: false })} owed</div>
            <div className="mt-3">{nw.length > 1 ? <NetWorthArea points={nw} /> : <p className="py-10 text-center text-sm text-muted-foreground">History builds as you refresh. Plaid only provides today’s balances.</p>}</div>
          </section>

          <section className={CARD}>
            <div className="text-sm text-muted-foreground">Card payments due</div>
            {dues.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">Nothing due in the next 30 days.</p> : (
              <ul className="mt-3 divide-y">
                {dues.slice(0, 5).map(({ v, l }) => {
                  const d = daysBetween(t, l!.next_payment_due_date!);
                  return (
                    <li key={v.account.account_id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0"><div className="truncate font-medium">{v.account.name}</div><div className="text-xs text-muted-foreground">{d < 0 ? `${-d} days overdue` : d === 0 ? 'Due today' : `Due in ${d} days`} · {shortDate(l!.next_payment_due_date!)}</div></div>
                      <div className="text-right tabular-nums">{usd(l!.minimum_payment_amount)}<div className="text-xs text-muted-foreground">minimum</div></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6 [&>*]:min-w-0">
          <div className="space-y-4">
        <SectionLabel action={<Link href="/cards" className="inline-flex min-h-11 items-center font-medium text-primary">All cards</Link>}>Use it before you lose it</SectionLabel>
        <section className="rounded-3xl bg-card px-5 py-1 shadow-sm">
          {expiring.length === 0
            ? <p className="py-5 text-sm text-muted-foreground">{views.some((v) => v.file) ? 'Nothing expiring in the next 60 days.' : 'No benefits files matched your cards yet.'}</p>
            : <div className="divide-y">{expiring.map(({ card, cardKey, s }, i) => <BenefitRow key={`${cardKey}-${s.id}`} s={s} cardKey={cardKey} accountId={card.account_id} compact cardName={card.name} emphasis={i === 0} />)}</div>}
        </section>

        {attention.length > 0 && (
          <>
            <SectionLabel action={<Link href="/budgets" className="inline-flex min-h-11 items-center font-medium text-primary">Budgets</Link>}>Running hot</SectionLabel>
            <section className="space-y-4 rounded-3xl bg-card p-5 shadow-sm">
              {attention.map((l) => (
                <div key={l.category} className="space-y-1.5">
                  <div className="flex justify-between text-sm"><span className="font-medium">{l.label}</span><span className="tabular-nums text-muted-foreground">{usd(l.spent, { cents: false })} / {usd(l.limit, { cents: false })}</span></div>
                  <PaceBar spent={l.spent} limit={l.limit!} progress={sum.progress} pace={l.pace} />
                </div>
              ))}
            </section>
          </>
        )}

          </div>
          <div className="space-y-4">
        {recurring.length > 0 && (
          <>
            <SectionLabel action={<Link href="/recurring" className="inline-flex min-h-11 items-center font-medium text-primary">See all</Link>}>Coming up</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
              {recurring.map((r) => (
                <div key={r.key} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
                  <MerchantAvatar name={r.name} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.daysUntil <= 0 ? 'Today' : r.daysUntil === 1 ? 'Tomorrow' : `In ${r.daysUntil} days`} · {r.freq}</div></div>
                  <div className="font-medium tabular-nums">{usd(r.amount)}</div>
                </div>
              ))}
            </section>
          </>
        )}

        <SectionLabel action={<Link href="/transactions" className="inline-flex min-h-11 min-w-11 items-center justify-end font-medium text-primary">All</Link>}>Recent</SectionLabel>
        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          {recent.map((r, i) => (
            <div key={i} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
              <MerchantAvatar name={r.name} />
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.name}</div><div className="truncate text-xs text-muted-foreground">{shortDate(r.date)} · {cardNames.get(r.account_id) ?? r.account}</div></div>
              <span className={`font-medium tabular-nums ${r.amount < 0 ? 'text-good' : ''}`}>{r.amount < 0 ? '+' : ''}{usd(Math.abs(r.amount))}</span>
            </div>
          ))}
        </section>
          </div>
        </div>
      </Body>
    </>
  );
}
