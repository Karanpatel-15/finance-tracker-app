'use client';
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A card panel with art and a one-line summary that stays visible; the long benefit list folds away. */
export function CollapsibleCard({ id, art, title, subtitle, summary, header, children, defaultOpen = true }: {
  id: string; art?: string | null; title: React.ReactNode; subtitle?: React.ReactNode; summary?: React.ReactNode;
  header?: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const key = `card-open:${id}`;
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => { const v = localStorage.getItem(key); if (v != null) setOpen(v === '1'); }, [key]);
  const toggle = () => setOpen((o) => { localStorage.setItem(key, o ? '0' : '1'); return !o; });
  return (
    <section className="overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm">
      <div className="flex items-center gap-4 p-4 sm:p-5">
        {art && (
          // Every card, whatever its source artwork, gets the same credit-card ratio frame.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art} alt="" width={96} height={60} className="aspect-[1.586] w-24 shrink-0 rounded-lg object-cover ring-1 ring-white/10 sm:w-28" />
        )}
        <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-lg font-semibold leading-tight">{title}</div>
            {subtitle && <div className="truncate text-sm text-muted-foreground">{subtitle}</div>}
            {summary && <div className="mt-1 text-sm text-muted-foreground">{summary}</div>}
          </div>
          <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open && (
        <div className="space-y-4 border-t p-4 sm:p-5">
          {header}
          {children}
        </div>
      )}
    </section>
  );
}
