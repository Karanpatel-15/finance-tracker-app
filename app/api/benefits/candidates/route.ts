import { NextResponse } from 'next/server';
import { get } from '@/lib/db';
import { benefitCandidates, loadCards, periodBounds, usedFrom, type Reset } from '@/lib/benefits';

export const dynamic = 'force-dynamic';

// Transactions in a benefit's current period on one card, flagged with what we think belongs to it.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const accountId = q.get('account_id') ?? '', cardKey = q.get('card_key') ?? '', benefitId = q.get('benefit_id') ?? '';
  const card = loadCards().find((c) => c.card_key === cardKey);
  const b = card?.benefits.find((x) => x.id === benefitId);
  if (!card || !b) return NextResponse.json({ error: 'unknown benefit' }, { status: 404 });
  const reset = ((b.reset ?? (b.period === 'annual' ? 'calendar_year' : b.period)) ?? 'calendar_year') as Reset;
  const opened = get<{ opened_on: string | null }>('SELECT opened_on FROM card_settings WHERE account_id = ?', accountId)?.opened_on ?? null;
  const at = q.get('at');
  const when = at && /^\d{4}-\d{2}-\d{2}$/.test(at) ? new Date(`${at}T12:00:00`) : new Date();
  const bounds = periodBounds(reset, when, opened);
  if (!bounds) return NextResponse.json({ error: 'Set the card’s open date first.' }, { status: 400 });
  const items = benefitCandidates(card, accountId, b, bounds);
  const face = b.amount ?? 0;
  return NextResponse.json({
    benefit: { id: b.id, name: b.name, face, type: b.type ?? 'credit', requires_enrollment: !!b.requires_enrollment, notes: b.notes ?? null },
    period: bounds, items, summary: usedFrom(items, face),
    manual_used: get<{ used_amount: number }>('SELECT used_amount FROM benefit_overrides WHERE card_key = ? AND benefit_id = ? AND period_key = ?', cardKey, benefitId, bounds.key)?.used_amount ?? null,
  });
}
