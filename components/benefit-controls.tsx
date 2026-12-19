'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function MarkUsed({ cardKey, benefitId, periodKey, face, used, manual }: { cardKey: string; benefitId: string; periodKey: string; face: number; used: number; manual: boolean }) {
  const router = useRouter();
  const set = async (amount: number | null) => {
    await post('/api/benefits/usage', { card_key: cardKey, benefit_id: benefitId, period_key: periodKey, used_amount: amount });
    router.refresh();
  };
  const done = used >= face && face > 0;
  return (
    <div className="flex gap-1.5">
      <Button size="sm" variant={done ? 'outline' : 'default'} className="h-7 px-2.5 text-xs" onClick={() => set(done ? 0 : face)}>{done ? 'Mark unused' : 'Mark used'}</Button>
      {manual && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => set(null)}>Auto</Button>}
    </div>
  );
}

export function OpenedOnInput({ accountId, value }: { accountId: string; value: string | null }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      Opened
      <Input type="date" className="h-8 w-40 text-sm" defaultValue={value ?? ''}
        onBlur={async (e) => { if ((value ?? '') === e.target.value) return; await post(`/api/accounts/${accountId}/opened`, { opened_on: e.target.value || null }); router.refresh(); }} />
    </label>
  );
}

export function CardPicker({ accountId, value, options }: { accountId: string; value: string; options: { key: string; name: string }[] }) {
  const router = useRouter();
  return (
    <Select value={value || 'auto'} onValueChange={async (v) => { await post(`/api/accounts/${accountId}/card`, { card_key: v === 'auto' ? null : v }); router.refresh(); }}>
      <SelectTrigger size="sm" className="w-52"><SelectValue placeholder="Benefits file" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">Auto-detect</SelectItem>
        {options.map((o) => <SelectItem key={o.key} value={o.key}>{o.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Log an amount for the current period without touching transactions. */
export function QuickLog({ cardKey, benefitId, periodKey, face, used, manual }: { cardKey: string; benefitId: string; periodKey: string; face: number; used: number; manual: boolean }) {
  const router = useRouter();
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const set = async (amount: number | null) => {
    setBusy(true);
    await post('/api/benefits/usage', { card_key: cardKey, benefit_id: benefitId, period_key: periodKey, used_amount: amount });
    setBusy(false); setV(''); router.refresh();
  };
  const done = face > 0 ? used >= face : used > 0;
  if (face === 0) {
    return <Button size="sm" variant={done ? 'outline' : 'default'} className="h-7 px-2.5 text-xs" disabled={busy} onClick={() => set(done ? 0 : 1)}>{done ? 'Undo done' : 'Mark done'}</Button>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="relative w-24"><span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
        <Input type="number" min="0" step="1" inputMode="decimal" className="h-7 pl-5 text-xs tabular-nums" value={v} placeholder="Amount" aria-label="Amount used"
          onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && v !== '' && set(Number(v))} /></div>
      <Button size="sm" variant="secondary" className="h-7 px-2.5 text-xs" disabled={busy || v === ''} onClick={() => set(Number(v))}>Log</Button>
      <Button size="sm" variant={done ? 'outline' : 'default'} className="h-7 px-2.5 text-xs" disabled={busy} onClick={() => set(done ? 0 : face)}>{done ? 'Clear' : `Used full $${face}`}</Button>
      {manual && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={busy} onClick={() => set(null)}>Auto</Button>}
    </div>
  );
}
