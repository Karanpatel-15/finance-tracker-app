'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleDollarSign, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Item { id: string; date: string; name: string; amount: number; kind: 'purchase' | 'credit' | 'refund'; suggested: boolean; included: boolean }
interface Data {
  benefit: { id: string; name: string; face: number; type: string; requires_enrollment: boolean; notes: string | null };
  period: { key: string; start: string; end: string };
  items: Item[];
  manual_used: number | null;
}

const usd = (n: number) => Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function BenefitDialog({ accountId, cardKey, benefitId, used, face, manual, label, at, open: openProp, onOpenChange, hideTrigger = false }: {
  accountId: string; cardKey: string; benefitId: string; used: number; face: number; manual: boolean; label?: string;
  at?: string; open?: boolean; onOpenChange?: (o: boolean) => void; hideTrigger?: boolean;
}) {
  const router = useRouter();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (o: boolean) => { setOpenState(o); onOpenChange?.(o); };
  const [amount, setAmount] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setData(null); setErr(null); setQ('');
    fetch(`/api/benefits/candidates?${new URLSearchParams({ account_id: accountId, card_key: cardKey, benefit_id: benefitId, ...(at ? { at } : {}) })}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Could not load'); return j as Data; })
      .then((j) => { setData(j); setPicked(new Set(j.items.filter((i) => i.included).map((i) => i.id))); setAmount(j.manual_used != null ? String(j.manual_used) : ''); })
      .catch((e) => setErr(e.message));
  }, [open, accountId, cardKey, benefitId, at]);

  const items = data?.items ?? [];
  const chosen = items.filter((i) => picked.has(i.id));
  const creditItems = chosen.filter((i) => i.amount < 0 && i.kind !== 'refund');
  const spend = Math.max(0, chosen.filter((i) => i.amount > 0 || i.kind === 'refund').reduce((s, i) => s + i.amount, 0));
  const credit = -creditItems.reduce((s, i) => s + i.amount, 0);
  const faceV = data?.benefit.face ?? face;
  const counted = faceV > 0 ? Math.min(faceV, credit > 0 ? credit : spend) : chosen.length > 0 ? 1 : 0;
  const others = useMemo(() => items.filter((i) => !picked.has(i.id) && (q === '' || i.name.toLowerCase().includes(q.toLowerCase()))), [items, picked, q]);

  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const done = async (fn: () => Promise<unknown>) => { setBusy(true); await fn(); setBusy(false); setOpen(false); router.refresh(); };

  const save = () => done(() => post('/api/benefits/links', {
    card_key: cardKey, benefit_id: benefitId, period_key: data!.period.key,
    decisions: items.filter((i) => picked.has(i.id) !== i.suggested).map((i) => ({ transaction_id: i.id, included: picked.has(i.id) })),
  }));
  const usage = (amount: number | null) => done(() => post('/api/benefits/usage', { card_key: cardKey, benefit_id: benefitId, period_key: data!.period.key, used_amount: amount }));

    return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs">{label ?? 'Link transactions'}</Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{data?.benefit.name ?? 'Benefit'}</DialogTitle>
          <DialogDescription>{data ? `${data.period.start} to ${data.period.end}` : 'Loading…'}{data?.benefit.requires_enrollment ? ' · enrollment required' : ''}</DialogDescription>
          {data?.benefit.notes && <p className="text-xs leading-relaxed text-muted-foreground">{data.benefit.notes}</p>}
        </DialogHeader>

        {err && <p className="text-sm text-bad">{err}</p>}
        {!data && !err && <p className="text-sm text-muted-foreground">Looking through this card’s transactions…</p>}

        {data && (
          <div className="space-y-4">
            <div className={cn('rounded-lg border p-3 text-sm', counted >= faceV && faceV > 0 ? 'border-good/50 bg-good/10' : 'bg-muted/50')}>
              {chosen.length === 0 ? (
                <span className="text-muted-foreground">No transactions linked yet. Tick the ones that belong to this benefit below.</span>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="flex items-center gap-1.5"><Receipt className="size-4 text-muted-foreground" /> Spent <b className="tabular-nums">{usd(spend)}</b></span>
                    <span className="flex items-center gap-1.5"><CircleDollarSign className="size-4 text-muted-foreground" /> Credit received <b className="tabular-nums">{usd(credit)}</b></span>
                    {faceV > 0 && <span className="ml-auto font-medium tabular-nums">{usd(counted)} of {usd(faceV)} captured</span>}
                  </div>
                  {credit === 0 && spend > 0 && <p className="mt-1.5 text-xs text-muted-foreground">No statement credit has posted yet. It can take a few days. Counting your purchase for now.</p>}
                  {credit > 0 && spend > 0 && credit < spend && faceV > 0 && <p className="mt-1.5 text-xs text-muted-foreground">You spent {usd(spend - credit)} more than the credit covered.</p>}
                </>
              )}
            </div>

            <div className="rounded-lg border p-3">
              <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Or just log an amount</div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-28"><span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                  <Input type="number" min="0" step="1" inputMode="decimal" className="h-8 pl-6 tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" aria-label="Amount used" /></div>
                <Button size="sm" variant="secondary" disabled={busy || amount === ''} onClick={() => usage(Number(amount))}>Save amount</Button>
                {faceV > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => usage(faceV)}>Full {usd(faceV)}</Button>}
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => usage(0)}>None</Button>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">No transaction needed. This replaces the transaction totals for this period until you press Reset.</p>
            </div>

            {chosen.length > 0 && (
              <section>
                <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Linked to this benefit</h3>
                <ul className="divide-y rounded-lg border">
                  {[...chosen].sort((a, b) => a.kind.localeCompare(b.kind) || b.date.localeCompare(a.date)).map((i) => (
                    <Row key={i.id} i={i} checked onToggle={() => toggle(i.id)} />
                  ))}
                </ul>
              </section>
            )}

            <section>
              <div className="mb-1 flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{chosen.length ? 'Other transactions this period' : 'Transactions this period'}</h3>
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-7 w-36 text-xs" aria-label="Search transactions" />
              </div>
              {others.length === 0 ? <p className="text-sm text-muted-foreground">Nothing else matches.</p> : (
                <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                  {others.slice(0, 60).map((i) => <Row key={i.id} i={i} checked={false} onToggle={() => toggle(i.id)} />)}
                </ul>
              )}
            </section>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex gap-1.5">
            {(manual || data?.manual_used != null) && <Button variant="ghost" size="sm" disabled={!data || busy} onClick={() => usage(null)}>Reset to transactions</Button>}
          </div>
          <Button disabled={!data || busy} onClick={save}><Check className="size-4" />Use these transactions</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ i, checked, onToggle }: { i: Item; checked: boolean; onToggle: () => void }) {
  return (
    <li>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
        <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={checked} onChange={onToggle} />
        <span className="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">{i.date}</span>
        <span className="min-w-0 flex-1 truncate">{i.name}{i.suggested && !checked && <span className="ml-2 text-xs text-primary">suggested</span>}</span>
        <span className={cn('shrink-0 tabular-nums', i.amount < 0 && 'text-good')}>{i.amount < 0 ? '+' : ''}{usd(i.amount)}{i.kind !== 'purchase' && <span className="ml-1 text-xs text-muted-foreground">{i.kind}</span>}</span>
      </label>
    </li>
  );
}
