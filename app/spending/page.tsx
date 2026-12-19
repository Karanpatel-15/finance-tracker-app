import Link from 'next/link';
import { ChevronRight, Calculator, HandCoins, Banknote, Scale } from 'lucide-react';
import { PERIODS, history, rangeOf, spendByCategoryIn, totalsIn, type Period } from '@/lib/spending';
import { monthSummary } from '@/lib/budget';
import { sliceColor } from '@/lib/palette';
import { today, usd } from '@/lib/format';
import { Body, PageHeader, SectionLabel } from '@/components/page-header';
import { SpendingDonut } from '@/components/spending-donut';
import { SyncButton } from '@/components/sync-button';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const PLURAL: Record<Period, string> = { week: 'this week', month: 'this month', quarter: 'this quarter', year: 'this year' };

export default async function Spending({ searchParams }: { searchParams: Promise<{ p?: string; at?: string }> }) {
  const sp = await searchParams;
  const p: Period = (PERIODS as string[]).includes(sp.p ?? '') ? (sp.p as Period) : 'month';
  const now = today();
  const hist = history(p, now, p === 'year' ? 4 : 6);
  const sel = rangeOf(p, sp.at && /^\d{4}-\d{2}-\d{2}$/.test(sp.at) ? sp.at : now);
  const selected = hist.find((h) => h.start === sel.start) ?? hist[hist.length - 1];
  const cats = spendByCategoryIn(selected.start, selected.end);
  const { spend, income } = totalsIn(selected.start, selected.end);
  const slices = cats.slice(0, 7).map((c, i) => ({ ...c, color: sliceColor(i) }));
  const rest = cats.slice(7).reduce((s, c) => s + c.amount, 0);
  if (rest > 0) slices.push({ category: 'OTHER', label: 'Other', amount: rest, count: 0, color: sliceColor(7) });
  const max = Math.max(1, ...hist.flatMap((h) => [h.income, h.spend]));
  const bud = monthSummary();
  const isCurrent = selected.start === rangeOf(p, now).start;

  return (
    <>
      <PageHeader title="Spending" actions={<SyncButton />}>
        <nav aria-label="Time period" className="mt-4 flex justify-center gap-2">
          {PERIODS.map((x) => (
            <Link key={x} href={`/spending?p=${x}`} aria-current={x === p ? 'true' : undefined}
              className={cn('rounded-full px-4 py-2 text-sm font-medium capitalize transition-colors', x === p ? 'bg-white text-primary' : 'bg-black/25 text-white hover:bg-black/35')}>{x}</Link>
          ))}
        </nav>
        <div className="mt-4 flex justify-center gap-2 px-0.5 py-0.5" role="list">
          {hist.map((h) => {
            const on = h.start === selected.start;
            return (
              <Link key={h.start} role="listitem" href={`/spending?p=${p}&at=${h.start}`} aria-label={`${h.label}: income ${usd(h.income, { cents: false })}, spend ${usd(h.spend, { cents: false })}`}
                className={cn('flex h-[92px] min-w-11 max-w-14 flex-1 basis-0 flex-col items-center justify-end gap-1 rounded-xl border px-1 pb-1.5 transition-colors', on ? 'border-white bg-black/25 ring-1 ring-white' : 'border-white/40 hover:bg-black/15')}>
                <div className="flex h-12 items-end gap-1">
                  <span className="w-2.5 rounded-full bg-white" style={{ height: `${Math.max(6, (h.income / max) * 100)}%` }} />
                  <span className="w-2.5 rounded-full bg-white/50" style={{ height: `${Math.max(6, (h.spend / max) * 100)}%`, backgroundImage: 'radial-gradient(rgba(255,255,255,.9) 1px, transparent 1.2px)', backgroundSize: '3px 3px' }} />
                </div>
                <span className="text-xs text-white">{h.short}</span>
              </Link>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center gap-4 text-xs text-white">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-white" />Income</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-white/50" />Total spend</span>
        </div>
      </PageHeader>

      <Body>
        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          <Row icon={HandCoins} label="Income" value={usd(income, { cents: false })} />
          <Row icon={Banknote} label="Total spend" value={usd(spend, { cents: false })} />
          <Row icon={Scale} label="Net income" value={usd(income - spend, { cents: false })} tone={income - spend >= 0 ? 'good' : 'bad'} last />
        </section>

        <Link href="/budgets" className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-sm transition-colors active:bg-muted">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted"><Calculator className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{bud.totalBudget > 0 ? 'Budgets' : 'Start a budget'}</span>
            <span className="block text-sm text-muted-foreground">{bud.totalBudget > 0 ? `${usd(bud.budgetedSpent, { cents: false })} of ${usd(bud.totalBudget, { cents: false })} used this month` : 'Set monthly limits and track your pace'}</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>

        <SectionLabel>Breakdown</SectionLabel>
        <section className="rounded-3xl bg-card p-5 shadow-sm">
          <SpendingDonut slices={slices} total={usd(spend, { cents: false })} caption={`Total spend ${isCurrent ? PLURAL[p] : `in ${selected.label}`}`} />
        </section>

        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          {slices.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No spending in this period.</p>}
          {slices.map((c) => {
            const row = (
              <>
                <span className="grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: c.color }} aria-hidden>{c.label[0]}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.label}</span><span className="block text-xs text-muted-foreground">{spend > 0 ? Math.round((c.amount / spend) * 100) : 0}%{c.count > 0 && ` · ${c.count} transaction${c.count > 1 ? 's' : ''}`}</span></span>
                <span className="font-medium tabular-nums">{usd(c.amount, { cents: false })}</span>
              </>
            );
            return c.category === 'OTHER'
              ? <div key={c.category} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">{row}</div>
              : <Link key={c.category} href={`/transactions?category=${c.category}`} className="flex items-center gap-4 border-b px-4 py-3 transition-colors last:border-0 active:bg-muted">{row}</Link>;
          })}
        </section>
      </Body>
    </>
  );
}

function Row({ icon: Icon, label, value, tone, last }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; tone?: 'good' | 'bad'; last?: boolean }) {
  return (
    <div className={cn('flex items-center gap-4 px-4 py-4', !last && 'border-b')}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted"><Icon className="size-5" /></span>
      <span className="flex-1 text-lg">{label}</span>
      <span className={cn('text-lg font-semibold tabular-nums', tone === 'good' && 'text-good', tone === 'bad' && 'text-bad')}>{value}</span>
    </div>
  );
}
