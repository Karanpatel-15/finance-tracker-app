'use client';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';

export function SpendingDonut({ slices, total, caption }: { slices: { label: string; amount: number; color: string }[]; total: string; caption: string }) {
  const data = slices.length ? slices : [{ label: 'None', amount: 1, color: 'var(--border)' }];
  return (
    <div className="relative mx-auto aspect-square w-full max-w-72" role="img" aria-label={`${caption}: ${total}. ${slices.map((s) => `${s.label} ${Math.round(s.amount)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="amount" nameKey="label" innerRadius="82%" outerRadius="100%" startAngle={90} endAngle={-270} paddingAngle={data.length > 1 ? 2 : 0} cornerRadius={3} stroke="none" isAnimationActive={false}>
            {data.map((s, i) => <Cell key={i} fill={s.color} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="text-sm text-muted-foreground">{caption}</div>
        <div className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{total}</div>
      </div>
    </div>
  );
}
