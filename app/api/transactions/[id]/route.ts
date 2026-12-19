import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Override the category of one transaction (null clears it). Stored separately so syncs never overwrite it.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { category } = (await req.json()) as { category?: string | null };
  if (!category) run('DELETE FROM tx_overrides WHERE transaction_id = ?', id);
  else run('INSERT INTO tx_overrides (transaction_id,category) VALUES (?,?) ON CONFLICT(transaction_id) DO UPDATE SET category=excluded.category', id, category);
  return NextResponse.json({ ok: true });
}
