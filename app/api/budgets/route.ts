import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { category, monthly_limit } = (await req.json()) as { category?: string; monthly_limit?: number | null };
  if (!category) return NextResponse.json({ error: 'category required' }, { status: 400 });
  if (monthly_limit == null || Number.isNaN(Number(monthly_limit))) run('DELETE FROM budgets WHERE category = ?', category);
  else run('INSERT INTO budgets (category,monthly_limit) VALUES (?,?) ON CONFLICT(category) DO UPDATE SET monthly_limit=excluded.monthly_limit', category, Number(monthly_limit));
  return NextResponse.json({ ok: true });
}
