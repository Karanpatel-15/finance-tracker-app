import { detectRecurring } from '@/lib/recurring';
import { usd } from '@/lib/format';
import { Body, EmptyState, PageHeader, SectionLabel } from '@/components/page-header';
import { MerchantAvatar } from '@/components/merchant-avatar';
import { RecurringHide } from '@/components/recurring-hide';
import { SyncButton } from '@/components/sync-button';

export const dynamic = 'force-dynamic';

const when = (d: number) => (d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`);
const short = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function Recurring() {
  const all = detectRecurring(true);
  const active = all.filter((r) => !r.hidden);
  const hidden = all.filter((r) => r.hidden);
  const monthly = active.reduce((s, r) => s + r.monthly, 0);
  const upcoming = active.filter((r) => r.daysUntil <= 30);
  const dueSoon = upcoming.reduce((s, r) => s + r.amount, 0);
  const byCost = [...active].sort((a, b) => b.monthly - a.monthly);

  return (
    <>
      <PageHeader title="Recurring" actions={<SyncButton />}>
        <div className="mt-5 grid grid-cols-2 gap-3 text-center">
          <div><div className="text-3xl font-semibold tabular-nums">{usd(monthly)}</div><div className="text-xs text-white">per month, {active.length} charges</div></div>
          <div><div className="text-3xl font-semibold tabular-nums">{usd(dueSoon)}</div><div className="text-xs text-white">due in the next 30 days</div></div>
        </div>
      </PageHeader>
      <Body flat={active.length > 0}>
        {active.length === 0 ? (
          <EmptyState title="No recurring charges found yet">Charges that repeat on a steady schedule and price show up here once there are at least three of them. Sync more history, or link another account.</EmptyState>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6 [&>*]:min-w-0">
              <div className="space-y-4">
            <SectionLabel>Coming up</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
              {upcoming.length === 0 && <p className="p-5 text-sm text-muted-foreground">Nothing due in the next 30 days.</p>}
              {upcoming.map((r) => (
                <div key={r.key} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
                  <MerchantAvatar name={r.name} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{short(r.next)} · {when(r.daysUntil)}</div></div>
                  <div className="font-medium tabular-nums">{usd(r.amount)}</div>
                </div>
              ))}
            </section>

              </div>
              <div className="space-y-4">
            <SectionLabel>All recurring, by monthly cost</SectionLabel>
            <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
              {byCost.map((r) => (
                <div key={r.key} className="flex items-center gap-3 border-b py-3 pl-4 pr-2 last:border-0">
                  <MerchantAvatar name={r.name} />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.freq} · {usd(r.amount)} · last {short(r.last)}</div></div>
                  <div className="text-right"><div className="font-medium tabular-nums">{usd(r.monthly)}</div><div className="text-xs text-muted-foreground">/ month</div></div>
                  <RecurringHide k={r.key} hidden={false} name={r.name} />
                </div>
              ))}
            </section>
            <p className="px-2 text-xs text-muted-foreground">Detected from your transaction history, so a charge needs at least three occurrences (two for yearly) at a steady price. Tap the eye to hide anything that isn’t really recurring.</p>
              </div>
            </div>
          </>
        )}
        {hidden.length > 0 && (
          <details className="rounded-3xl bg-card shadow-sm">
            <summary className="cursor-pointer select-none px-5 py-4 text-sm font-medium">Hidden ({hidden.length})</summary>
            <div className="border-t">
              {hidden.map((r) => (
                <div key={r.key} className="flex items-center gap-3 border-b py-2.5 pl-4 pr-2 last:border-0">
                  <MerchantAvatar name={r.name} className="size-9 text-xs" />
                  <div className="min-w-0 flex-1 truncate text-sm">{r.name}</div>
                  <RecurringHide k={r.key} hidden name={r.name} />
                </div>
              ))}
            </div>
          </details>
        )}
      </Body>
    </>
  );
}
