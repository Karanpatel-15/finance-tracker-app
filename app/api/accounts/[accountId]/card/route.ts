import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const { card_key } = (await req.json()) as { card_key?: string | null };
  run('UPDATE accounts SET card_key = ? WHERE account_id = ?', card_key ?? null, accountId);
  return NextResponse.json({ ok: true });
}
