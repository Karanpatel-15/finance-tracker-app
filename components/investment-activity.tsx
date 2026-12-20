'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface ActivityRow {
  id: string; accountId: string; securityId?: string | null; account: string; date: string; name: string; ticker: string | null;
  kind: string; kindLabel: string; quantity: number | null; price: number | null; amount: number;
}

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const selectCls = 'h-10 rounded-full border bg-card px-3 text-sm md:h-8 md:rounded-md';
const PAGE = 25;

export function InvestmentActivity({ rows, accounts, kinds }: { rows: ActivityRow[]; accounts: { id: string; name: string }[]; kinds: { value: string; label: string }[] }) {
  const [account, setAccount] = useState('');
  const [kind, setKind] = useState('');
  const [shown, setShown] = useState(PAGE);
  const data = useMemo(() => rows.filter((r) => (!account || r.accountId === account) && (!kind || r.kind === kind)), [rows, account, kind]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {accounts.length > 1 && (
          <select aria-label="Account" className={selectCls} value={account} onChange={(e) => { setAccount(e.target.value); setShown(PAGE); }}>
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
        <select aria-label="Type" className={selectCls} value={kind} onChange={(e) => { setKind(e.target.value); setShown(PAGE); }}>
          <option value="">All activity</option>
          {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </div>
      <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="Investment activity">
        {data.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No activity matches.</p>}
        {data.slice(0, shown).map((r) => {
          const inflow = r.kind === 'income' || r.kind === 'contribution' || r.kind === 'sell';
          return (
            <div key={r.id} className="flex items-center justify-between gap-3 border-b px-4 py-3.5 last:border-0">
              <div className="min-w-0">
                <div className="truncate font-medium">
                  {r.securityId && r.kind !== 'contribution' && r.kind !== 'transfer' && r.kind !== 'withdrawal' ? <Link href={`/investments/holdings/${encodeURIComponent(r.securityId)}`} className="hover:underline">{r.ticker ?? r.name}</Link> : (r.ticker ?? r.name)}
                </div>
                <div className="truncate text-sm text-muted-foreground">
                  {r.kindLabel}{r.quantity != null && r.quantity !== 0 && r.kind !== 'income' && ` · ${Math.abs(r.quantity).toLocaleString('en-US', { maximumFractionDigits: 4 })} sh`}{r.price ? ` @ ${usd(r.price)}` : ''}
                </div>
                <div className="truncate text-sm text-muted-foreground">{r.date} · {r.account}</div>
              </div>
              <div className={cn('shrink-0 font-medium tabular-nums', inflow && 'text-good')}>{usd(Math.abs(r.amount))}</div>
            </div>
          );
        })}
      </section>
      {data.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="w-full rounded-full border bg-card py-2.5 text-sm font-medium">Show more ({data.length - shown} left)</button>
      )}
    </div>
  );
}
