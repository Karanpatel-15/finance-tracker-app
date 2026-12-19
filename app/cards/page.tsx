import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AlertTriangle } from 'lucide-react';
import { CollapsibleCard } from '@/components/collapsible-card';
import { cardViews } from '@/lib/benefits';
import { liabilities } from '@/lib/liabilities';
import { usd } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BenefitRow } from '@/components/benefit-row';
import { CardPicker, OpenedOnInput } from '@/components/benefit-controls';
import { EmptyState, PageHeader } from '@/components/page-header';
import { SyncButton } from '@/components/sync-button';

export const dynamic = 'force-dynamic';

export default function Cards() {
  const views = cardViews();
  const liab = liabilities();
  return (
    <>
      <PageHeader title="Cards" subtitle="Benefit definitions live in data/benefits/*.json, one file per card. Verify amounts against your issuer." actions={<SyncButton />} />
      {views.length === 0 && <EmptyState title="No credit cards connected">Add an account on Home and your credit cards appear here with their balances, APR, due date and benefits.</EmptyState>}
      <div className="space-y-5">
        {views.map((v) => {
          const a = v.account;
          const l = liab[a.account_id];
          const util = a.credit_limit ? (a.balance_current ?? 0) / a.credit_limit : null;
          const fee = v.file?.annual_fee ?? 0;
          const credits = v.statuses.filter((s) => s.type === 'credit' || s.type === 'perk');
          const earning = v.statuses.filter((s) => s.type === 'earning');
          const bonus = v.statuses.filter((s) => s.type === 'welcome_bonus');
          const art = v.file && existsSync(join(process.cwd(), 'public', 'cards', `${v.file.card_key}.png`)) ? `/cards/${v.file.card_key}.png` : null;
          const open = credits.filter((s) => s.face > 0 && s.used < s.face && s.days_left != null && s.days_left <= 30).length;
          const sorted = [...credits].sort((x, y) => (x.days_left ?? 9999) - (y.days_left ?? 9999));
          return (
            <CollapsibleCard
              key={a.account_id}
              id={a.account_id}
              art={art}
              title={<>{a.name} {a.mask && <span className="font-normal text-muted-foreground">••{a.mask}</span>}</>}
              subtitle={v.file?.name ?? a.institution_name}
              summary={v.file && v.ytd.available > 0 ? <><span className="font-medium tabular-nums text-foreground">{usd(v.ytd.captured, { cents: false })}</span> of {usd(v.ytd.available, { cents: false })} captured{fee > 0 && <> · {v.ytd.captured >= fee ? 'covers' : 'below'} the {usd(fee, { cents: false })} fee</>}{open > 0 && <> · <span className="text-warn">{open} open</span></>}</> : undefined}
              header={<>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <dl className="grid flex-1 grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div><dt className="text-xs text-muted-foreground">Balance</dt><dd className="tabular-nums">{usd(a.balance_current)}{util != null && <span className="text-muted-foreground"> · {Math.round(util * 100)}% used</span>}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Purchase APR</dt><dd>{l?.purchase_apr != null ? `${l.purchase_apr}%` : '—'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Next payment</dt><dd>{l?.next_payment_due_date ? `${l.next_payment_due_date} · ${usd(l.minimum_payment_amount)} min` : '—'}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Annual fee</dt><dd>{v.file ? usd(fee, { cents: false }) : '—'}</dd></div>
                  </dl>
                  <div className="flex flex-wrap items-center gap-3">
                    <OpenedOnInput accountId={a.account_id} value={v.opened_on} />
                    <CardPicker accountId={a.account_id} value={a.card_key ?? ''} options={v.files.map((f) => ({ key: f.card_key, name: f.name }))} />
                  </div>
                </div>
              </>}
            >
                {!v.file ? (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No benefits file matched this card. Ask Claude Code to generate <code>data/benefits/&lt;card&gt;.json</code> for “{a.name}” (see <code>_template.json</code>), or pick one above.</div>
                ) : (
                  <>
                    {v.ytd.available > 0 && (
                      <div className="rounded-lg bg-muted/60 p-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <span><span className="text-lg font-semibold tabular-nums">{usd(v.ytd.captured, { cents: false })}</span> captured this year of {usd(v.ytd.available, { cents: false })} available</span>
                          {fee > 0 && <Badge variant={v.ytd.captured >= fee ? 'default' : 'outline'}>{v.ytd.captured >= fee ? `Covers the ${usd(fee, { cents: false })} fee` : `${usd(fee - v.ytd.captured, { cents: false })} to cover the fee`}</Badge>}
                        </div>
                        <Progress value={Math.min(100, (v.ytd.captured / v.ytd.available) * 100)} className="mt-2 h-1.5" />
                      </div>
                    )}
                    {v.file.notes && <details className="text-xs text-muted-foreground"><summary className="cursor-pointer select-none hover:text-foreground">About these benefits</summary><p className="mt-1.5 max-w-prose leading-relaxed">{v.file.notes}</p></details>}
                    {v.stale && <div className="flex items-center gap-2 text-xs text-warn"><AlertTriangle className="size-3.5" /> {v.file.last_verified ? `Benefits last verified ${v.file.last_verified}.` : 'Benefits have not been verified.'} Check them against the issuer’s page and set last_verified.</div>}
                    {sorted.length > 0 && <section><h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Credits & perks</h3><div className="divide-y">{sorted.map((s) => <BenefitRow key={s.id} s={s} cardKey={v.file!.card_key} accountId={a.account_id} />)}</div></section>}
                    {bonus.length > 0 && <section><h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Welcome bonus</h3><div className="divide-y">{bonus.map((s) => <BenefitRow key={s.id} s={s} cardKey={v.file!.card_key} accountId={a.account_id} />)}</div></section>}
                    {earning.length > 0 && <section><h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Earning</h3><div className="divide-y">{earning.map((s) => <BenefitRow key={s.id} s={s} cardKey={v.file!.card_key} accountId={a.account_id} />)}</div></section>}
                  </>
                )}
            </CollapsibleCard>
          );
        })}
      </div>
    </>
  );
}
