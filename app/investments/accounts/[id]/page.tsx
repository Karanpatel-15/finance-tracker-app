import { notFound } from 'next/navigation';
import { KIND_LABEL, activity, allocation, balanceHistory, flowSummary, holdings, investmentAccount, lastChange, monthlyFlows, summarize } from '@/lib/investments';
import { sliceColor } from '@/lib/palette';
import { usd } from '@/lib/format';
import { Body, PageHeader, SectionLabel } from '@/components/page-header';
import { SpendingDonut } from '@/components/spending-donut';
import { SyncButton } from '@/components/sync-button';
import { FlowBars } from '@/components/charts';
import { HistoryChart } from '@/components/history-chart';
import { InvestmentActivity } from '@/components/investment-activity';
import { BackLink, LinkRow, StatTiles, pct, shares, signed } from '@/components/investments-ui';

export const dynamic = 'force-dynamic';

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = investmentAccount(decodeURIComponent(id));
  if (!a) notFound();
  const hs = holdings().filter((h) => h.account_id === a.account_id);
  const hsTotal = hs.reduce((s, h) => s + h.value, 0);
  const sum = summarize(hs);
  const alloc = allocation(hs);
  const acts = activity({ accountId: a.account_id });
  const flow = flowSummary(acts);
  const months = monthlyFlows(acts);
  const hist = balanceHistory(a.account_id);
  const change = lastChange(hist);

  return (
    <>
      <PageHeader title={a.name} subtitle={`${a.institution ?? ''} · ${a.subtype ?? 'investment'}${a.mask ? ` ••${a.mask}` : ''}`} leading={<BackLink href="/investments" label="Investments" />} actions={<SyncButton />}>
        <div className="mt-2 text-center text-white">
          <div className="text-4xl font-semibold tracking-tight tabular-nums">{usd(a.balance, { cents: false })}</div>
          <div className="text-sm">{sum.gain != null && sum.gainPct != null ? `${signed(sum.gain)} (${pct(sum.gainPct)}) all time` : 'Cost basis not reported'}</div>
          {change && Math.abs(change.amount) >= 0.5 && <div className="text-xs text-white/80">{signed(change.amount)} since {change.since}</div>}
        </div>
      </PageHeader>
      <Body>
        <section className="rounded-3xl bg-card p-5 shadow-sm">
          <HistoryChart points={hist} label={a.name} emptyNote="History builds as you sync. This account’s chart starts from your first sync and grows daily." />
        </section>

        <StatTiles items={[
          { label: 'Contributed YTD', value: usd(flow.contributionsYtd, { cents: false }) },
          { label: 'Dividends & interest YTD', value: usd(flow.incomeYtd, { cents: false }) },
          { label: 'Positions', value: String(hs.filter((h) => !h.is_cash).length), sub: hs.some((h) => h.is_cash) ? `+ ${usd(hs.filter((h) => h.is_cash).reduce((s, h) => s + h.value, 0), { cents: false })} cash` : undefined },
          { label: 'Fees YTD', value: usd(flow.feesYtd, { cents: false }) },
        ]} />

        {hs.length > 0 ? (
          <>
            <SectionLabel>Allocation</SectionLabel>
            <section className="rounded-3xl bg-card p-5 shadow-sm">
              <SpendingDonut slices={alloc.map((x, i) => ({ ...x, color: sliceColor(i) }))} total={usd(hsTotal, { cents: false })} caption="Invested" />
              <ul className="mt-4 space-y-2">
                {alloc.map((x, i) => (
                  <li key={x.label} className="flex items-center gap-3 text-sm">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: sliceColor(i) }} aria-hidden />
                    <span className="min-w-0 flex-1">{x.label}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round((x.amount / hsTotal) * 100)}%</span>
                    <span className="w-24 text-right tabular-nums">{usd(x.amount, { cents: false })}</span>
                  </li>
                ))}
              </ul>
            </section>

            <SectionLabel>Holdings</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="Holdings">
              {hs.map((h) => (
                <LinkRow key={h.security_id} href={`/investments/holdings/${encodeURIComponent(h.security_id)}`}
                  title={h.ticker ?? h.name}
                  subtitle={`${h.ticker ? `${h.name} · ` : ''}${shares(h.quantity)} sh${h.price != null ? ` @ ${usd(h.price)}` : ''}`}
                  value={h.value} gain={h.gain} gainPct={h.gain != null && h.cost_basis ? h.gain / h.cost_basis : null} weight={hsTotal > 0 ? h.value / hsTotal : 0} />
              ))}
            </section>
          </>
        ) : (
          <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-sm">No holdings were reported for this account, so only its balance is shown.</p>
        )}

        {acts.length > 0 && (
          <>
            <SectionLabel>Activity</SectionLabel>
            {months.some((m) => m.contributions > 0 || m.income > 0) && (
              <section className="rounded-3xl bg-card p-5 shadow-sm">
                <h2 className="text-sm font-medium text-muted-foreground">Contributions and income by month</h2>
                <div className="mt-3"><FlowBars data={months} /></div>
              </section>
            )}
            <InvestmentActivity
              rows={acts.map((x) => ({ id: x.id, accountId: x.account_id, securityId: x.security_id, account: x.account_name, date: x.date, name: x.name, ticker: x.ticker, kind: x.kind, kindLabel: KIND_LABEL[x.kind], quantity: x.quantity, price: x.price, amount: x.amount }))}
              accounts={[]}
              kinds={(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).filter((k) => acts.some((x) => x.kind === k)).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            />
          </>
        )}
      </Body>
    </>
  );
}
