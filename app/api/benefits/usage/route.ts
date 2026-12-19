import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Manual override of "used" for a benefit in a period; used_amount null clears it (back to auto-matching).
export async function POST(req: Request) {
  const b = (await req.json()) as { card_key: string; benefit_id: string; period_key: string; used_amount: number | null };
  if (b.used_amount == null) run('DELETE FROM benefit_overrides WHERE card_key=? AND benefit_id=? AND period_key=?', b.card_key, b.benefit_id, b.period_key);
  else run(
    'INSERT INTO benefit_overrides (card_key,benefit_id,period_key,used_amount) VALUES (?,?,?,?) ON CONFLICT(card_key,benefit_id,period_key) DO UPDATE SET used_amount=excluded.used_amount',
    b.card_key, b.benefit_id, b.period_key, Number(b.used_amount),
  );
  return NextResponse.json({ ok: true });
}
