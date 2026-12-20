import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usd } from '@/lib/format';
import { cn } from '@/lib/utils';

export const pct = (n: number, digits = 1) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(digits)}%`;
export const signed = (n: number) => `${n >= 0 ? '+' : '−'}${usd(Math.abs(n))}`;

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex h-10 items-center gap-0.5 rounded-full pr-3 text-sm text-white/90 hover:text-white">
      <ChevronLeft className="size-4" aria-hidden />{label}
    </Link>
  );
}

export function Gain({ gain, pctValue, className }: { gain: number | null; pctValue?: number | null; className?: string }) {
  if (gain == null) return null;
  return <span className={cn('tabular-nums', gain >= 0 ? 'text-good' : 'text-destructive', className)}>{signed(gain)}{pctValue != null && ` (${pct(pctValue)})`}</span>;
}

export function StatTiles({ items }: { items: { label: string; value: string; sub?: React.ReactNode }[] }) {
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="rounded-3xl bg-card p-4 shadow-sm">
          <div className="text-xs text-muted-foreground">{i.label}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{i.value}</div>
          {i.sub && <div className="mt-0.5 text-xs text-muted-foreground">{i.sub}</div>}
        </div>
      ))}
    </section>
  );
}

/** One tappable row: title, subtitle lines, value, optional gain, and a thin bar showing its share of the whole. */
export function LinkRow({ href, title, subtitle, detail, value, gain, gainPct, weight }: {
  href: string; title: React.ReactNode; subtitle?: React.ReactNode; detail?: React.ReactNode; value: number; gain?: number | null; gainPct?: number | null; weight?: number;
}) {
  return (
    <Link href={href} className="block border-b px-4 py-3.5 last:border-0 hover:bg-muted/40">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium">{title}</div>
          {subtitle && <div className="truncate text-sm text-muted-foreground">{subtitle}</div>}
          {detail && <div className="truncate text-sm text-muted-foreground">{detail}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <div className="font-medium tabular-nums">{usd(value)}</div>
            {gain != null && <div className="text-sm"><Gain gain={gain} pctValue={gainPct} /></div>}
          </div>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </div>
      </div>
      {weight != null && weight > 0 && (
        <div className="mt-2 flex items-center gap-2" aria-label={`${(weight * 100).toFixed(1)}% of total`}>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${Math.min(100, weight * 100)}%` }} /></div>
          <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{(weight * 100).toFixed(1)}%</span>
        </div>
      )}
    </Link>
  );
}

export const shares = (q: number) => q.toLocaleString('en-US', { maximumFractionDigits: 4 });
