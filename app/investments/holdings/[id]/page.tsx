import { notFound } from 'next/navigation';
import { KIND_LABEL, activity, activityCoverage, holdings, lastChange, positions, securityHistory, securityStats, typeLabel } from '@/lib/investments';
import { usd } from '@/lib/format';
import { Body, PageHeader, SectionLabel } from '@/components/page-header';
import { SyncButton } from '@/components/sync-button';
import { HistoryChart } from '@/components/history-chart';
import { InvestmentActivity } from '@/components/investment-activity';
import { BackLink, LinkRow, StatTiles, pct, shares, signed } from '@/components/investments-ui';

export const dynamic = 'force-dynamic';

export default async function HoldingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const securityId = decodeURIComponent(id);
  const hs = holdings();
  const p = positions(hs).find((x) => x.security_id === securityId);
  const acts = activity({ securityId });
  if (!p && acts.length === 0) notFound();
  const total = hs.reduce((s, h) => s + h.value, 0);
  const stats = securityStats(acts);
  const hist = securityHistory(securityId);
  const change = lastChange(hist);
  const cov = activityCoverage();
  const name = p?.name ?? acts[0]?.name ?? 'Security';
  const ticker = p?.ticker ?? acts[0]?.ticker ?? null;

  return (
    <>
      <PageHeader title={ticker ?? name} subtitle={ticker ? `${name} · ${typeLabel(p?.type)}` : typeLabel(p?.type)} leading={<BackLink href="/investments" label="Investments" />} actions={<SyncButton />}>
        <div className="mt-2 text-center text-white">
          {p ? (
            <>
              <div className="text-4xl font-semibold tracking-tight tabular-nums">{usd(p.value, { cents: false })}</div>
              <div className="text-sm">{p.gain != null && p.gainPct != null ? `${signed(p.gain)} (${pct(p.gainPct)}) all time` : `${shares(p.quantity)} shares${p.price != null ? ` @ ${usd(p.price)}` : ''}`}</div>
              {change && Math.abs(change.amount) >= 0.5 && <div className="text-xs text-white/80">{signed(change.amount)} since {change.since}</div>}
            </>
          ) : <div className="text-sm">You no longer hold this</div>}
        </div>
      </PageHeader>
      <Body>
        <section className="rounded-3xl bg-card p-5 shadow-sm">
          <HistoryChart points={hist} label={ticker ?? name} emptyNote="Value history for each holding starts with your next sync and grows daily." />
        </section>

        {p && (
          <StatTiles items={[
            { label: 'Shares', value: shares(p.quantity), sub: p.price != null ? `@ ${usd(p.price)}` : undefined },
            { label: 'Share of portfolio', value: total > 0 ? `${((p.value / total) * 100).toFixed(1)}%` : '—' },
            { label: 'Cost basis', value: p.costBasis != null ? usd(p.costBasis, { cents: false }) : '—', sub: p.costBasis != null && p.quantity > 0 ? `${usd(p.costBasis / p.quantity)} / sh` : 'not reported' },
            { label: 'Dividends received', value: usd(stats.income, { cents: false }), sub: stats.dividends > 0 ? `${stats.dividends} payment${stats.dividends === 1 ? '' : 's'}` : undefined },
          ]} />
        )}

        {p && p.accounts.length > 0 && (
          <>
            <SectionLabel>Where you hold it</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
              {p.accounts.map((a) => (
                <LinkRow key={a.account_id} href={`/investments/accounts/${encodeURIComponent(a.account_id)}`} title={a.account_name} subtitle={`${shares(a.quantity)} sh`} value={a.value} weight={p.value > 0 ? a.value / p.value : 0} />
              ))}
            </section>
          </>
        )}

        <SectionLabel>Transactions</SectionLabel>
        {acts.length > 0 ? (
          <>
            <StatTiles items={[
              { label: 'Bought', value: usd(stats.bought, { cents: false }), sub: `${stats.buys} buy${stats.buys === 1 ? '' : 's'}${stats.avgBuy != null ? ` · avg ${usd(stats.avgBuy)}` : ''}` },
              { label: 'Sold', value: usd(stats.sold, { cents: false }), sub: `${stats.sells} sell${stats.sells === 1 ? '' : 's'}` },
              { label: 'Dividends', value: usd(stats.income, { cents: false }) },
              { label: 'Net invested', value: usd(stats.bought - stats.sold, { cents: false }), sub: 'bought − sold' },
            ]} />
            <InvestmentActivity
              rows={acts.map((x) => ({ id: x.id, accountId: x.account_id, securityId: x.security_id, account: x.account_name, date: x.date, name: x.name, ticker: x.ticker, kind: x.kind, kindLabel: KIND_LABEL[x.kind], quantity: x.quantity, price: x.price, amount: x.amount }))}
              accounts={[...new Map(acts.map((x) => [x.account_id, { id: x.account_id, name: x.account_name }])).values()]}
              kinds={(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).filter((k) => acts.some((x) => x.kind === k)).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            />
            <p className="px-1 text-sm text-muted-foreground">Totals cover only the transactions imported so far (up to two years). Older buys and sells are not included, so they will not match your full cost basis.</p>
          </>
        ) : (
          <p className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-sm">{`No transactions for this holding in what Plaid has imported so far${cov.oldest ? ` (${cov.count} total, back to ${cov.oldest})` : ''}. Plaid loads recent activity first and backfills older history in the background, which can take hours. Refreshing sooner won’t speed it up.`}</p>
        )}
      </Body>
    </>
  );
}
