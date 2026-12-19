'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';

export function BudgetLimitInput({ category, limit }: { category: string; limit: number | null }) {
  const [v, setV] = useState(limit?.toString() ?? '');
  const router = useRouter();
  const save = async () => {
    if ((limit?.toString() ?? '') === v) return;
    await fetch('/api/budgets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ category, monthly_limit: v === '' ? null : Number(v) }) });
    router.refresh();
  };
  return (
    <div className="relative w-28">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
      <Input className="h-8 pl-6 text-right tabular-nums" type="number" min="0" step="10" inputMode="decimal" value={v} placeholder="No limit"
        onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} aria-label={`Monthly limit for ${category}`} />
    </div>
  );
}
