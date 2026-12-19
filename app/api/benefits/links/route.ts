import { NextResponse } from 'next/server';
import { run, tx } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Save which transactions count toward a benefit this period. Clears any manual "mark used" so the transactions decide.
export async function POST(req: Request) {
  const b = (await req.json()) as { card_key: string; benefit_id: string; period_key: string; decisions: { transaction_id: string; included: boolean }[] };
  if (!b.card_key || !b.benefit_id || !b.period_key || !Array.isArray(b.decisions)) return NextResponse.json({ error: 'bad request' }, { status: 400 });
  tx(() => {
    run('DELETE FROM benefit_links WHERE card_key = ? AND benefit_id = ? AND period_key = ?', b.card_key, b.benefit_id, b.period_key);
    for (const d of b.decisions) {
      run('INSERT INTO benefit_links (card_key,benefit_id,period_key,transaction_id,included) VALUES (?,?,?,?,?)', b.card_key, b.benefit_id, b.period_key, d.transaction_id, d.included ? 1 : 0);
    }
    run('DELETE FROM benefit_overrides WHERE card_key = ? AND benefit_id = ? AND period_key = ?', b.card_key, b.benefit_id, b.period_key);
  });
  return NextResponse.json({ ok: true });
}
