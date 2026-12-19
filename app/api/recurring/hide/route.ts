import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { key, hidden } = (await req.json().catch(() => ({}))) as { key?: string; hidden?: boolean };
  if (!key || typeof key !== 'string') return NextResponse.json({ error: 'key required' }, { status: 400 });
  if (hidden === false) run('DELETE FROM recurring_hidden WHERE key = ?', key);
  else run('INSERT OR IGNORE INTO recurring_hidden (key) VALUES (?)', key);
  return NextResponse.json({ ok: true });
}
