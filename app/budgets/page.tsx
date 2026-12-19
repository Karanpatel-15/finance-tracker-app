import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthSummary, dailyCumulative } from '@/lib/budget';
import { monthKey, monthLabel, shiftMonth, usd } from '@/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BudgetBars, PaceChart } from '@/components/charts';
import { PaceBar } from '@/components/pace-bar';
import { BudgetLimitInput } from '@/components/budget-limit-input';
import { EmptyState, PageHeader, Body } from '@/components/page-header';
import { SyncButton } from '@/components/sync-button';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const TONE = { none: '', good: 'text-good', warn: 'text-warn', bad: 'text-bad' } as const;

export default async function Budgets({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : monthKey();
  const sum = monthSummary(month);
  const series = dailyCumulative(month);
  const budgeted = sum.lines.filter((l) => l.limit != null);
  const isCurrent = month === monthKey();

  return (
    <>
      <PageHeader
        title="Budgets"
        subtitle={<>Transfers, loan payments and income are not counted as spending.</>}
        actions={<>
          <div className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon" className="size-8 max-md:size-11"><Link href={`/budgets?m=${shiftMonth(month, -1)}`} aria-label="Previous month"><ChevronLeft className="size-4" /></Link></Button>
            <span className="min-w-36 text-center text-sm font-medium text-white">{monthLabel(month)}</span>
            <Button asChild variant="outline" size="icon" className="size-8" aria-disabled={isCurrent}><Link href={`/budgets?m=${shiftMonth(month, 1)}`} aria-label="Next month" className={cn(isCurrent && 'pointer-events-none opacity-40')}><ChevronRight className="size-4" /></Link></Button>
          </div>
          <SyncButton />
        </>}
      />
      <Body>

      {sum.lines.length === 0 ? (
        <EmptyState title="No spending this month yet">Connect an account on Home, then refresh.</EmptyState>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card><CardHeader><CardDescription>Spent</CardDescription><CardTitle className="text-2xl tabular-nums">{usd(sum.totalSpent, { cents: false })}</CardTitle></CardHeader></Card>
            <Card><CardHeader><CardDescription>Budgeted</CardDescription><CardTitle className="text-2xl tabular-nums">{sum.totalBudget ? usd(sum.totalBudget, { cents: false }) : '—'}</CardTitle></CardHeader></Card>
            <Card><CardHeader><CardDescription>{isCurrent ? 'Safe to spend per day' : 'Left'}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{isCurrent ? (sum.safePerDay != null ? usd(sum.safePerDay, { cents: false }) : '—') : sum.totalBudget ? usd(sum.totalBudget - sum.budgetedSpent, { cents: false }) : '—'}</CardTitle></CardHeader></Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle>Pace</CardTitle><CardDescription>Cumulative spending vs. your budget spread evenly over the month</CardDescription></CardHeader><CardContent><PaceChart data={series} /></CardContent></Card>
            <Card><CardHeader><CardTitle>Budget vs. actual</CardTitle><CardDescription>Categories with a limit</CardDescription></CardHeader>
              <CardContent>{budgeted.length ? <BudgetBars data={budgeted.map((l) => ({ label: l.label, spent: Math.round(l.spent), limit: l.limit }))} /> : <p className="text-sm text-muted-foreground">Set a limit on any category below.</p>}</CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Categories</CardTitle><CardDescription>Edit a limit and press Enter. Click a category to see its transactions.</CardDescription></CardHeader>
            <CardContent className="divide-y">
              {sum.lines.map((l) => (
                <div key={l.category} className="grid items-center gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[1fr_minmax(120px,200px)_120px_auto]">
                  <Link href={`/transactions?category=${l.category}`} className="-my-2.5 inline-block py-2.5 font-medium hover:underline">{l.label}</Link>
                  <div>{l.limit != null ? <PaceBar spent={l.spent} limit={l.limit} progress={isCurrent ? sum.progress : 1} pace={l.pace} /> : <div className="h-2" />}</div>
                  <div className={cn('text-sm tabular-nums sm:text-right', TONE[l.pace])}>{usd(l.spent, { cents: false })}{l.limit != null && <span className="text-muted-foreground"> / {usd(l.limit, { cents: false })}</span>}</div>
                  <BudgetLimitInput key={`${month}-${l.category}-${l.limit}`} category={l.category} limit={l.limit} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </Body>
    </>
  );
}
