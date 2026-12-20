'use client';
import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '@/lib/utils';

const usd0 = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const axis = { stroke: 'var(--muted-foreground)', fontSize: 11, tickLine: false, axisLine: false } as const;

const RANGES = [
  { id: '1W', days: 7 }, { id: '1M', days: 30 }, { id: '3M', days: 90 }, { id: 'YTD', days: -1 }, { id: '1Y', days: 365 }, { id: 'All', days: 0 },
] as const;

const cutoff = (days: number, last: string) => {
  if (days === 0) return '0000-00-00';
  if (days === -1) return `${last.slice(0, 4)}-01-01`;
  const d = new Date(last + 'T12:00:00'); d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

/** Value-over-time chart with range tabs and the change for the chosen range. The y-axis is padded so a near-flat line doesn't read as a cliff. */
export function HistoryChart({ points, label, emptyNote }: { points: { date: string; value: number }[]; label: string; emptyNote: string }) {
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('All');
  const shown = useMemo(() => {
    if (points.length === 0) return [];
    const last = points[points.length - 1].date;
    const from = cutoff(RANGES.find((r) => r.id === range)!.days, last);
    const f = points.filter((p) => p.date >= from);
    return f.length >= 2 ? f : points.slice(-2);
  }, [points, range]);

  if (points.length < 2) return <p className="py-8 text-center text-sm text-muted-foreground">{emptyNote}</p>;

  const first = shown[0], last = shown[shown.length - 1];
  const change = last.value - first.value;
  const lo = Math.min(...shown.map((p) => p.value)), hi = Math.max(...shown.map((p) => p.value));
  const pad = Math.max((hi - lo) * 0.25, last.value * 0.01);
  const up = change >= 0;

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-muted-foreground">{label}</div>
          <div className={cn('text-sm tabular-nums', up ? 'text-good' : 'text-destructive')}>
            {up ? '+' : '−'}{usd2(Math.abs(change))}{first.value > 0 && ` (${up ? '+' : '−'}${Math.abs((change / first.value) * 100).toFixed(2)}%)`} <span className="text-muted-foreground">since {first.date}</span>
          </div>
        </div>
        <div className="flex gap-0.5 rounded-full bg-muted p-0.5" role="tablist" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={range === r.id} onClick={() => setRange(r.id)}
              className={cn('rounded-full px-2.5 py-1 text-xs font-medium', range === r.id ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{r.id}</button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={shown} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <defs><linearGradient id="hist" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" {...axis} minTickGap={40} tickFormatter={(d: string) => d.slice(5)} />
            <YAxis {...axis} tickFormatter={usd0} width={68} domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} />
            <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: 'var(--muted-foreground)' }} formatter={(v) => [usd2(Number(v)), label]} />
            <Area dataKey="value" stroke="var(--chart-1)" strokeWidth={2} fill="url(#hist)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
