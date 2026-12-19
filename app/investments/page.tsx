import { AlertTriangle } from 'lucide-react';
import { allocation, holdings, investmentAccounts, itemsNeedingConsent, summarize } from '@/lib/investments';
import { sliceColor } from '@/lib/palette';
import { usd } from '@/lib/format';
import { Body, EmptyState, PageHeader, SectionLabel } from '@/components/page-header';
import { ConnectButton } from '@/components/connect-button';
import { SpendingDonut } from '@/components/spending-donut';
import { SyncButton } from '@/components/sync-button';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const pct = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(1)}%`;
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${usd(Math.abs(n))}`;

export default function Investments() {
  const accts = investmentAccounts();
  const hs = holdings();
  const need = itemsNeedingConsent();
  const total = accts.reduce((s, a) => s + a.balance, 0);
  const alloc = allocation(hs);
  const allocTotal = alloc.reduce((s, a) => s + a.amount, 0);
  const sum = summarize(hs);
  const institutions = [...new Set(accts.map((a) => a.institution).filter(Boolean))].join(' · ');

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

        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          {accts.map((a) => (
            <div key={a.account_id} className="flex items-center justify-between gap-3 border-b px-4 py-3.5 last:border-0">
              <div className="min-w-0">
                <div className="truncate font-medium">{a.name}{a.mask && <span className="font-normal text-muted-foreground"> ••{a.mask}</span>}</div>
                <div className="text-sm text-muted-foreground">{a.institution} · {a.subtype ?? 'investment'}{total > 0 && ` · ${Math.round((a.balance / total) * 100)}% of total`}</div>
              </div>
              <div className="shrink-0 font-medium tabular-nums">{usd(a.balance)}</div>
            </div>
          ))}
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

            <SectionLabel>Holdings</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="Holdings">
              {hs.map((h) => (
                <div key={`${h.account_id}-${h.ticker}-${h.name}`} className="flex items-center justify-between gap-3 border-b px-4 py-3.5 last:border-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{h.ticker ?? h.name}</div>
                    <div className="truncate text-sm text-muted-foreground">{h.ticker ? `${h.name} · ` : ''}{h.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })} sh{h.price != null && ` @ ${usd(h.price)}`}</div>
                    <div className="truncate text-sm text-muted-foreground">{h.account_name}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-medium tabular-nums">{usd(h.value)}</div>
                    {h.gain != null && h.cost_basis != null && <div className={cn('text-sm tabular-nums', h.gain >= 0 ? 'text-good' : 'text-destructive')}>{signed(h.gain)} ({pct(h.gain / h.cost_basis)})</div>}
                  </div>
                </div>
              ))}
            </section>
            <p className="px-1 text-sm text-muted-foreground">Prices are as of the institution’s last update, and gains use the cost basis it reports, which some accounts such as a 401(k) leave blank.</p>
          </>
        )}
      </Body>
    </>
  );
}
