'use client';
import { useState } from 'react';
import { BenefitDialog } from '@/components/benefit-dialog';
import type { PeriodCell } from '@/lib/benefits';
import { cn } from '@/lib/utils';

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** One quiet cell per period. Colour says used / partial / missed, and the label says which period. Click a cell to edit it. */
export function PeriodStrip({ accountId, cardKey, benefitId, cells, face }: { accountId: string; cardKey: string; benefitId: string; cells: PeriodCell[]; face: number }) {
  const [sel, setSel] = useState<PeriodCell | null>(null);
  const roomy = cells.length <= 4; // half-years and quarters show the amount; months stay tiny
  return (
    <>
      <div role="list" className={cn('grid gap-1', roomy ? (cells.length === 2 ? 'grid-cols-2' : 'grid-cols-4') : 'grid-cols-6 sm:grid-cols-12')}>
        {cells.map((c) => {
          const text = c.state === 'full' ? (face > 0 ? usd(c.used) : 'done') : c.state === 'partial' ? `${usd(c.used)} / ${usd(c.face)}` : c.when === 'past' ? 'missed' : '';
          return (
            <button key={c.key} role="listitem" type="button" onClick={() => setSel(c)}
              aria-label={`${c.label}${c.when === 'current' ? ' (current)' : ''}: ${text || 'not used yet'}. Edit`}
              title={`${c.start} to ${c.end}`}
              className={cn(
                'min-h-11 rounded-md border text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
                roomy ? 'px-2.5 py-1.5' : 'px-1 py-1 text-center',
                c.state === 'full' && 'border-transparent bg-good/20',
                c.state === 'partial' && 'border-transparent bg-warn/20',
                c.state === 'empty' && (c.when === 'future' ? 'border-dashed border-border/60' : 'border-border/70 bg-muted/40'),
                c.when === 'current' && 'ring-1 ring-foreground/50',
              )}>
              <div className={cn('text-xs leading-tight', c.state === 'empty' ? 'text-muted-foreground' : 'text-foreground/80')}>{c.label}</div>
              {roomy && <div className={cn('mt-0.5 h-4 text-xs leading-4 tabular-nums', c.state === 'full' ? 'text-good' : c.state === 'partial' ? 'text-warn' : 'text-muted-foreground')}>{text}</div>}
            </button>
          );
        })}
      </div>
      {sel && <BenefitDialog hideTrigger accountId={accountId} cardKey={cardKey} benefitId={benefitId} at={sel.start} used={sel.used} face={face} manual={sel.manual} open onOpenChange={(o) => !o && setSel(null)} />}
    </>
  );
}
