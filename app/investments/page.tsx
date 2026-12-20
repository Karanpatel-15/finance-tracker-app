import { AlertTriangle } from 'lucide-react';
import { KIND_LABEL, activity, activityCoverage, allocation, balanceHistory, flowSummary, holdings, investmentAccounts, itemsNeedingConsent, lastChange, monthlyFlows, positions, summarize } from '@/lib/investments';
import { sliceColor } from '@/lib/palette';
import { usd } from '@/lib/format';
import { Body, EmptyState, PageHeader, SectionLabel } from '@/components/page-header';
import { ConnectButton } from '@/components/connect-button';
import { SpendingDonut } from '@/components/spending-donut';
import { SyncButton } from '@/components/sync-button';
import { FlowBars } from '@/components/charts';
import { HistoryChart } from '@/components/history-chart';
import { InvestmentActivity } from '@/components/investment-activity';
import { Gain, LinkRow, StatTiles, pct, shares, signed } from '@/components/investments-ui';

export const dynamic = 'force-dynamic';

export default function Investments() {
  const accts = investmentAccounts();
  const hs = holdings();
  const need = itemsNeedingConsent();
  const total = accts.reduce((s, a) => s + a.balance, 0);
  const alloc = allocation(hs);
  const allocTotal = alloc.reduce((s, a) => s + a.amount, 0);
  const sum = summarize(hs);
  const pos = positions(hs);
  const posTotal = pos.reduce((s, p) => s + p.value, 0);
  const acts = activity();
  const cov = activityCoverage();
  const flow = flowSummary(acts);
  const months = monthlyFlows(acts);
  const hist = balanceHistory();
  const change = lastChange(hist);
  const institutions = [...new Set(accts.map((a) => a.institution).filter(Boolean))].join(' · ');
  const top = pos.filter((p) => !p.is_cash)[0];
  const top5 = pos.filter((p) => !p.is_cash).slice(0, 5).reduce((s, p) => s + p.value, 0);

  if (accts.length === 0) {
    return (
      <>
        <PageHeader title="Investments" subtitle="401(k), IRA, brokerage and HSA" actions={<SyncButton />} />
        <Body><EmptyState title="No investment accounts linked">Use “Add account” on the Accounts page and pick your brokerage, for example Fidelity.</EmptyState></Body>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Investments" subtitle={institutions || undefined} actions={<SyncButton />}>
        <div className="mt-2 text-center text-white">
          <div className="text-4xl font-semibold tracking-tight tabular-nums">{usd(total, { cents: false })}</div>
          <div className="text-sm">
            {sum.gain != null && sum.gainPct != null ? `${signed(sum.gain)} (${pct(sum.gainPct)}) all time` : `across ${accts.length} account${accts.length === 1 ? '' : 's'}`}
          </div>
          {change && Math.abs(change.amount) >= 0.5 && <div className="text-xs text-white/80">{signed(change.amount)} since {change.since}</div>}
        </div>
      </PageHeader>
      <Body>
        {need.map((n) => (
          <section key={n.item_id} className="flex flex-wrap items-center gap-3 rounded-3xl border border-warn/40 bg-card p-4 text-sm shadow-sm">
            <AlertTriangle className="size-5 shrink-0 text-warn" aria-hidden />
            <p className="min-w-0 flex-1">Showing balances only. Allow {n.institution ?? 'this institution'} to share holdings to see what you own and your gains.</p>
            <ConnectButton itemId={n.item_id} addInvestments label="Allow holdings" />
          </section>
        ))}

        <section className="rounded-3xl bg-card p-5 shadow-sm">
          <HistoryChart points={hist} label="Portfolio value" emptyNote="History builds as you sync. Plaid only provides today’s balances, so the chart starts from your first sync and grows daily." />
        </section>

        <StatTiles items={[
          { label: 'Contributed YTD', value: usd(flow.contributionsYtd, { cents: false }) },
          { label: 'Dividends & interest YTD', value: usd(flow.incomeYtd, { cents: false }) },
          { label: 'Largest position', value: top && posTotal > 0 ? `${((top.value / posTotal) * 100).toFixed(1)}%` : '—', sub: top ? (top.ticker ?? top.name) : undefined },
          { label: 'Top 5 share', value: posTotal > 0 ? `${((top5 / posTotal) * 100).toFixed(0)}%` : '—', sub: 'of holdings' },
        ]} />

        <SectionLabel>Accounts</SectionLabel>
        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          {accts.map((a) => {
            const s = summarize(hs.filter((h) => h.account_id === a.account_id));
            return (
              <LinkRow key={a.account_id} href={`/investments/accounts/${encodeURIComponent(a.account_id)}`}
                title={<>{a.name}{a.mask && <span className="font-normal text-muted-foreground"> ••{a.mask}</span>}</>}
                subtitle={`${a.institution ?? ''} · ${a.subtype ?? 'investment'}`}
                value={a.balance} gain={s.gain} gainPct={s.gainPct} weight={total > 0 ? a.balance / total : 0} />
            );
          })}
        </section>

        {hs.length > 0 && (
          <>
            <SectionLabel>Allocation</SectionLabel>
            <section className="rounded-3xl bg-card p-5 shadow-sm">
              <SpendingDonut slices={alloc.map((a, i) => ({ ...a, color: sliceColor(i) }))} total={usd(allocTotal, { cents: false })} caption="Invested" />
              <ul className="mt-4 space-y-2">
                {alloc.map((a, i) => (
                  <li key={a.label} className="flex items-center gap-3 text-sm">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: sliceColor(i) }} aria-hidden />
                    <span className="min-w-0 flex-1">{a.label}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round((a.amount / allocTotal) * 100)}%</span>
                    <span className="w-24 text-right tabular-nums">{usd(a.amount, { cents: false })}</span>
                  </li>
                ))}
              </ul>
            </section>

            <SectionLabel>Holdings · all accounts combined</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="Holdings">
              {pos.map((p) => (
                <LinkRow key={p.security_id} href={`/investments/holdings/${encodeURIComponent(p.security_id)}`}
                  title={p.ticker ?? p.name}
                  subtitle={`${p.ticker ? `${p.name} · ` : ''}${shares(p.quantity)} sh${p.price != null ? ` @ ${usd(p.price)}` : ''}`}
                  detail={p.accounts.length > 1 ? `Held in ${p.accounts.length} accounts` : p.accounts[0]?.account_name}
                  value={p.value} gain={p.gain} gainPct={p.gainPct} weight={posTotal > 0 ? p.value / posTotal : 0} />
              ))}
            </section>
            <p className="px-1 text-sm text-muted-foreground">Prices are as of the institution’s last update. Gains use the cost basis it reports, which some accounts such as a 401(k) leave blank.</p>
          </>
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
              rows={acts.map((a) => ({ id: a.id, accountId: a.account_id, securityId: a.security_id, account: a.account_name, date: a.date, name: a.name, ticker: a.ticker, kind: a.kind, kindLabel: KIND_LABEL[a.kind], quantity: a.quantity, price: a.price, amount: a.amount }))}
              accounts={accts.map((a) => ({ id: a.account_id, name: a.name }))}
              kinds={(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).filter((k) => acts.some((a) => a.kind === k)).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            />
            {cov.oldest && <p className="px-1 text-sm text-muted-foreground">{cov.count} transactions imported, back to {cov.oldest}. Plaid loads recent activity first and backfills older history in the background, so earlier months may appear over the next hours.</p>}
          </>
        )}
      </Body>
    </>
  );
}
