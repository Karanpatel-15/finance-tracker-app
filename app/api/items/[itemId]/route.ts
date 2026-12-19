import { NextResponse } from 'next/server';
import { get, run, tx } from '@/lib/db';
import { plaid, plaidErr } from '@/lib/plaid';
import { accessToken } from '@/lib/sync';

export const dynamic = 'force-dynamic';

export async function DELETE(_: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  if (!get('SELECT 1 FROM items WHERE item_id = ?', itemId)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  try {
    // Remove at Plaid first; deleting only the local row would leave the Item live and billed.
    await plaid().itemRemove({ access_token: accessToken(itemId) });
  } catch (e) {
    const p = plaidErr(e);
    if (p.error_code !== 'ITEM_NOT_FOUND') {
      console.error('item remove failed', p.error_type, p.error_code, p.request_id);
      return NextResponse.json({ error: p.display_message ?? p.error_code }, { status: 500 });
    }
  }
  tx(() => {
    run('DELETE FROM credit_liabilities WHERE account_id IN (SELECT account_id FROM accounts WHERE item_id = ?)', itemId);
    run('DELETE FROM transactions WHERE item_id = ?', itemId);
    run('DELETE FROM accounts WHERE item_id = ?', itemId);
    run('DELETE FROM items WHERE item_id = ?', itemId);
  });
  return NextResponse.json({ ok: true });
}
