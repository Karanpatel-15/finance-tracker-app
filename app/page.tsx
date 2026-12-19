import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { all } from '@/lib/db';
import { monthSummary, dailyCumulative } from '@/lib/budget';
import { cardViews, expiringBenefits } from '@/lib/benefits';
import { liabilities } from '@/lib/liabilities';
import { currentTotals, netWorthSeries } from '@/lib/networth';
import { categoryLabel } from '@/lib/categories';
import { daysBetween, monthKey, monthLabel, today, usd } from '@/lib/format';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PaceBar } from '@/components/pace-bar';
import { PaceChart, NetWorthArea } from '@/components/charts';
import { BenefitRow } from '@/components/benefit-row';
import { ConnectButton } from '@/components/connect-button';
import { SyncButton } from '@/components/sync-button';
import { EmptyState, PageHeader } from '@/components/page-header';

export const dynamic = 'force-dynamic';

export default function Home() {
  const items = all<{ item_id: string; status: string; last_synced_at: string | null }>('SELECT item_id,status,last_synced_at FROM items');
  if (items.length === 0) {
    return (
      <>
        <PageHeader title="Home" actions={<ConnectButton label="Add your first account" />} />
        <EmptyState title="Connect an account to get started">In Sandbox, pick any bank and sign in with <code>user_good</code> / <code>pass_good</code>. Your budgets, card benefits and net worth appear here.</EmptyState>
      </>
    );
  }

  const month = monthKey();
  const sum = monthSummary(month);
  const series = dailyCumulative(month);
  const views = cardViews();
  const expiring = expiringBenefits(views, 60).slice(0, 5);
  const liab = liabilities();
  const totals = currentTotals();
  const nw = netWorthSeries();
  const attention = sum.lines.filter((l) => l.pace === 'bad' || l.pace === 'warn').slice(0, 4);
  const t = today();
  const dues = views
    .map((v) => ({ v, l: liab[v.account.account_id] }))
    .filter((x) => x.l?.next_payment_due_date && daysBetween(t, x.l.next_payment_due_date!) <= 30)
    .sort((a, b) => a.l!.next_payment_due_date!.localeCompare(b.l!.next_payment_due_date!));
  const reconnect = items.filter((i) => i.status === 'login_required');
  const last = items.map((i) => i.last_synced_at).filter(Boolean).sort().at(-1);
  const stale = !last || Date.now() - new Date(last.replace(' ', 'T') + 'Z').getTime() > 6 * 3600 * 1000;
  const recent = all<{ date: string; name: string; amount: number; account: string }>(
    `SELECT t.date, COALESCE(t.merchant_name,t.name) name, t.amount, a.name account FROM transactions t JOIN accounts a ON a.account_id=t.account_id ORDER BY t.date DESC LIMIT 5`,
  );

  return (
    <>
      <PageHeader title="Home" subtitle={monthLabel(month)} actions={<><SyncButton stale={stale} /><ConnectButton variant="outline" /></>} />

      {reconnect.length > 0 && (
        <Link href="/accounts" className="mb-4 flex items-center gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          <AlertTriangle className="size-4 text-warn" /> {reconnect.length} connection{reconnect.length > 1 ? 's need' : ' needs'} to be reconnected. <span className="ml-auto flex items-center gap-1 font-medium">Fix <ArrowRight className="size-3.5" /></span>
        </Link>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardDescription>Spent this month</CardDescription>
            <CardTitle className="flex flex-wrap items-baseline gap-2 text-3xl tabular-nums">
              {usd(sum.totalSpent, { cents: false })}
              {sum.totalBudget > 0 && <span className="text-base font-normal text-muted-foreground">· {usd(sum.budgetedSpent, { cents: false })} of {usd(sum.totalBudget, { cents: false })} in budgeted categories</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {sum.totalBudget > 0 && (
              <>
                <PaceBar spent={sum.budgetedSpent} limit={sum.totalBudget} progress={sum.progress}
                  pace={sum.budgetedSpent > sum.totalBudget ? 'bad' : sum.budgetedSpent > sum.totalBudget * sum.progress * 1.1 ? 'warn' : 'good'} />
                {sum.budgetedSpent > sum.totalBudget
                  ? <p className="text-sm text-bad">Budgeted categories are {usd(sum.budgetedSpent - sum.totalBudget, { cents: false })} over their total limit.</p>
                  : sum.safePerDay != null && <p className="text-sm text-muted-foreground">About <span className="font-medium text-foreground">{usd(sum.safePerDay, { cents: false })}</span> a day left for the last {sum.daysLeft} days to stay within budget.</p>}
              </>
            )}
            <PaceChart data={series} />
            {sum.totalBudget === 0 && <p className="text-sm text-muted-foreground">Set monthly limits in <Link href="/budgets" className="underline">Budgets</Link> to see your pace.</p>}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Use it before you lose it</CardTitle>
            <CardDescription>Unused card credits resetting soonest</CardDescription>
          </CardHeader>
          <CardContent>
            {expiring.length === 0 ? (
              <p className="text-sm text-muted-foreground">{views.some((v) => v.file) ? 'Nothing expiring in the next 60 days.' : <>No benefits files yet. See <Link href="/cards" className="underline">Cards</Link>.</>}</p>
            ) : (
              <div className="divide-y">{expiring.map(({ card, cardKey, s }) => <BenefitRow key={`${cardKey}-${s.id}`} s={s} cardKey={cardKey} accountId={card.account_id} compact cardName={card.name} />)}</div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Needs attention</CardTitle><CardDescription>Categories running hot this month</CardDescription></CardHeader>
          <CardContent>
            {attention.length === 0 ? <p className="text-sm text-muted-foreground">{sum.totalBudget > 0 ? 'Everything is on pace.' : 'Set category limits to get pace alerts.'}</p> : (
              <div className="space-y-4">
                {attention.map((l) => (
                  <div key={l.category} className="space-y-1.5">
                    <div className="flex justify-between text-sm"><span className="font-medium">{l.label}</span><span className="tabular-nums text-muted-foreground">{usd(l.spent, { cents: false })} / {usd(l.limit, { cents: false })}</span></div>
                    <PaceBar spent={l.spent} limit={l.limit!} progress={sum.progress} pace={l.pace} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Upcoming payments</CardTitle><CardDescription>Credit cards due in 30 days</CardDescription></CardHeader>
          <CardContent>
            {dues.length === 0 ? <p className="text-sm text-muted-foreground">No payments due soon.</p> : (
              <ul className="space-y-3">
                {dues.map(({ v, l }) => {
                  const d = daysBetween(t, l!.next_payment_due_date!);
                  return (
                    <li key={v.account.account_id} className="flex items-center justify-between gap-3 text-sm">
                      <div><div className="font-medium">{v.account.name}</div><div className="text-xs text-muted-foreground">{d < 0 ? `${-d} days overdue` : d === 0 ? 'Due today' : `Due in ${d} days`} · {l!.next_payment_due_date}</div></div>
                      <div className="text-right tabular-nums">{usd(l!.minimum_payment_amount)}<div className="text-xs text-muted-foreground">minimum</div></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardDescription>Net worth</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{usd(totals.netWorth, { cents: false })}</CardTitle>
            <CardDescription>{usd(totals.assets, { cents: false })} assets · {usd(totals.liabilities, { cents: false })} owed</CardDescription>
          </CardHeader>
          <CardContent>
            {nw.length > 1 ? <NetWorthArea points={nw} /> : <p className="text-sm text-muted-foreground">History builds as you refresh. Plaid only provides today’s balances, so the chart starts from your first sync.</p>}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent</CardTitle><Link href="/transactions" className="text-xs text-muted-foreground hover:underline">All</Link></CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {recent.map((r, i) => (
                <li key={i} className="flex justify-between gap-3 text-sm"><div className="min-w-0"><div className="truncate font-medium">{r.name}</div><div className="truncate text-xs text-muted-foreground">{r.date} · {r.account}</div></div><span className="tabular-nums">{usd(r.amount)}</span></li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
