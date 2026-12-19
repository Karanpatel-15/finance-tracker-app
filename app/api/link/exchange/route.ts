import { NextResponse } from 'next/server';
import { CountryCode } from 'plaid/legacy';
import { all, get, run, tx } from '@/lib/db';
import { encrypt } from '@/lib/crypto';
import { plaid, plaidErr } from '@/lib/plaid';
import { refreshAccounts, refreshInvestments, refreshLiabilities, syncTransactions } from '@/lib/sync';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = (await req.json()) as {
    public_token?: string;
    item_id?: string; // update mode: no exchange, just mark healthy and resync
    metadata?: { institution?: { institution_id?: string; name?: string } | null; link_session_id?: string };
  };
  try {
    if (body.item_id) {
      run(`UPDATE items SET status='ok' WHERE item_id = ?`, body.item_id);
      const r = await syncTransactions(body.item_id);
      await refreshInvestments(body.item_id);
      return NextResponse.json({ ok: r.ok, note: r.note });
    }
    if (!body.public_token) return NextResponse.json({ error: 'missing public_token' }, { status: 400 });

    const ex = await plaid().itemPublicTokenExchange({ public_token: body.public_token });
    const token = ex.data.access_token;
    const itemId = ex.data.item_id;
    const instId = body.metadata?.institution?.institution_id ?? null;

    // Duplicate guard: Plaid never dedupes, and duplicate Items are billed.
    const acc = await plaid().accountsGet({ access_token: token });
    if (instId) {
      const existing = all<{ mask: string | null; subtype: string | null; type: string | null }>(
        'SELECT a.mask,a.subtype,a.type FROM accounts a JOIN items i ON i.item_id=a.item_id WHERE i.institution_id = ? AND i.item_id != ?',
        instId, itemId,
      );
      const dup = acc.data.accounts.some((a) =>
        existing.some((e) => e.mask && e.mask === a.mask && e.subtype === (a.subtype ?? null) && e.type === String(a.type)),
      );
      if (dup) {
        await plaid().itemRemove({ access_token: token });
        return NextResponse.json({ error: 'That institution/account is already connected.' }, { status: 409 });
      }
    }

    let instName = body.metadata?.institution?.name ?? null;
    if (instId) {
      try {
        const inst = await plaid().institutionsGetById({ institution_id: instId, country_codes: [CountryCode.Us] });
        instName = inst.data.institution.name;
      } catch { /* fall back to Link's name */ }
    }

    tx(() => {
      run('INSERT INTO items (item_id,access_token_enc,institution_id,institution_name) VALUES (?,?,?,?)', itemId, encrypt(token), instId, instName);
    });
    await refreshAccounts(itemId);
    const sync = await syncTransactions(itemId); // sync once at link time
    const liabErr = await refreshLiabilities(itemId);
    await refreshInvestments(itemId);
    const accounts = get<{ n: number }>('SELECT COUNT(*) n FROM accounts WHERE item_id = ?', itemId)?.n ?? 0;
    return NextResponse.json({ ok: true, institution: instName, accounts, note: sync.note ?? (liabErr ? `Liabilities: ${liabErr}` : undefined) });
  } catch (e) {
    const p = plaidErr(e);
    console.error('exchange failed', p.error_type, p.error_code, p.request_id, p.message ?? '');
    return NextResponse.json({ error: p.display_message ?? p.message ?? p.error_code }, { status: 500 });
  }
}
