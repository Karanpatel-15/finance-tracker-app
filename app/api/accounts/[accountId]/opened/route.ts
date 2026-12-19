import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const { opened_on } = (await req.json()) as { opened_on?: string | null };
  if (opened_on && !/^\d{4}-\d{2}-\d{2}$/.test(opened_on)) return NextResponse.json({ error: 'opened_on must be YYYY-MM-DD' }, { status: 400 });
  run('INSERT INTO card_settings (account_id,opened_on) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET opened_on=excluded.opened_on', accountId, opened_on || null);
  return NextResponse.json({ ok: true });
}
