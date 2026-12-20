'use client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const usd0 = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const tip = { contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }, labelStyle: { color: 'var(--muted-foreground)' } };
const axis = { stroke: 'var(--muted-foreground)', fontSize: 11, tickLine: false, axisLine: false } as const;

export function PaceChart({ data }: { data: { day: number; spent: number | null; budget: number }[] }) {
  const hasBudget = data.some((d) => d.budget > 0);
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="day" {...axis} interval={4} />
        <YAxis {...axis} tickFormatter={usd0} width={56} domain={[0, 'auto']} />
        <Tooltip {...tip} formatter={(v, n) => [usd0(Number(v)), n === 'spent' ? 'Spent' : 'Budget pace']} labelFormatter={(d) => `Day ${d}`} />
        {hasBudget && <Line dataKey="budget" stroke="var(--muted-foreground)" strokeDasharray="4 4" dot={false} strokeWidth={1.5} />}
        <Line dataKey="spent" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} connectNulls={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BudgetBars({ data }: { data: { label: string; spent: number; limit: number | null }[] }) {
  const h = Math.max(160, data.length * 44);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }} barGap={2}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" {...axis} tickFormatter={usd0} />
        <YAxis type="category" dataKey="label" {...axis} width={110} />
        <Tooltip {...tip} cursor={{ fill: 'var(--muted)' }} formatter={(v, n) => [usd0(Number(v)), n === 'spent' ? 'Spent' : 'Budget']} />
        <Bar dataKey="limit" fill="var(--border)" radius={[0, 4, 4, 0]} barSize={10} />
        <Bar dataKey="spent" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={10} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function NetWorthArea({ points }: { points: { date: string; netWorth: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={points} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <defs><linearGradient id="nw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={32} />
        <YAxis {...axis} tickFormatter={usd0} width={64} domain={['auto', 'auto']} />
        <Tooltip {...tip} formatter={(v) => [usd0(Number(v)), 'Net worth']} />
        <ReferenceLine y={0} stroke="var(--border)" />
        <Area dataKey="netWorth" stroke="var(--chart-1)" strokeWidth={2} fill="url(#nw)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ValueArea({ points, label = 'Value' }: { points: { date: string; value: number }[]; label?: string }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={points} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <defs><linearGradient id="inv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={32} />
        <YAxis {...axis} tickFormatter={usd0} width={64} domain={['auto', 'auto']} />
        <Tooltip {...tip} formatter={(v) => [usd0(Number(v)), label]} />
        <Area dataKey="value" stroke="var(--chart-1)" strokeWidth={2} fill="url(#inv)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function FlowBars({ data }: { data: { month: string; contributions: number; income: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" {...axis} tickFormatter={(m: string) => m.slice(5)} />
        <YAxis {...axis} tickFormatter={usd0} width={56} />
        <Tooltip {...tip} cursor={{ fill: 'var(--muted)' }} formatter={(v, n) => [usd0(Number(v)), n === 'contributions' ? 'Contributions' : 'Dividends & interest']} />
        <Bar dataKey="contributions" stackId="a" fill="var(--chart-1)" />
        <Bar dataKey="income" stackId="a" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
