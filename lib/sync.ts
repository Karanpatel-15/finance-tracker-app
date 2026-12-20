import type { InvestmentTransaction, RemovedTransaction, Security, Transaction } from 'plaid/legacy';
import { all, get, run, tx } from './db';
import { decrypt } from './crypto';
import { plaid, plaidErr, withRetry } from './plaid';

export interface ItemRow {
  item_id: string;
  access_token_enc: string;
  institution_id: string | null;
  institution_name: string | null;
  cursor: string | null;
  status: string;
}

export const accessToken = (itemId: string): string => {
  const row = get<ItemRow>('SELECT * FROM items WHERE item_id = ?', itemId);
  if (!row) throw new Error('Unknown item');
  return decrypt(row.access_token_enc);
};

export interface SyncResult {
  item_id: string;
  ok: boolean;
  added?: number;
  modified?: number;
  removed?: number;
  note?: string;
  error_code?: string;
}

/** Refresh the authoritative account list + cached balances (/accounts/get is free). */
export async function refreshAccounts(itemId: string) {
  const token = accessToken(itemId);
  const res = await withRetry(() => plaid().accountsGet({ access_token: token }));
  tx(() => {
    for (const a of res.data.accounts) {
      run(
        `INSERT INTO accounts (account_id,item_id,name,official_name,mask,type,subtype,balance_current,balance_available,credit_limit,iso_currency)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(account_id) DO UPDATE SET item_id=excluded.item_id,name=excluded.name,official_name=excluded.official_name,
           mask=excluded.mask,type=excluded.type,subtype=excluded.subtype,balance_current=excluded.balance_current,
           balance_available=excluded.balance_available,credit_limit=excluded.credit_limit,iso_currency=excluded.iso_currency`,
        a.account_id, itemId, a.name, a.official_name ?? null, a.mask ?? null, String(a.type), a.subtype ? String(a.subtype) : null,
        a.balances.current ?? null, a.balances.available ?? null, a.balances.limit ?? null,
        a.balances.iso_currency_code ?? a.balances.unofficial_currency_code ?? null,
      );
      // One balance snapshot per account per day, for the net-worth history.
      if (a.balances.current != null) {
        run(
          `INSERT INTO balance_history (account_id,date,current) VALUES (?,date('now','localtime'),?)
           ON CONFLICT(account_id,date) DO UPDATE SET current=excluded.current`,
          a.account_id, a.balances.current,
        );
      }
    }
  });
}

/** /transactions/sync: buffer every page, then persist data + cursor together. */
export async function syncTransactions(itemId: string): Promise<SyncResult> {
  const item = get<ItemRow>('SELECT * FROM items WHERE item_id = ?', itemId);
  if (!item) return { item_id: itemId, ok: false, note: 'unknown item' };
  const token = decrypt(item.access_token_enc);
  const startCursor = item.cursor ?? undefined;

  try {
    let attempt = 0;
    for (;;) {
      const added: Transaction[] = [];
      const modified: Transaction[] = [];
      const removed: RemovedTransaction[] = [];
      let cursor = startCursor;
      let hasMore = true;
      try {
        while (hasMore) {
          const res = await withRetry(() =>
            plaid().transactionsSync({
              access_token: token,
              cursor,
              count: 500,
              options: { include_personal_finance_category: true },
            }),
          );
          added.push(...res.data.added);
          modified.push(...res.data.modified);
          removed.push(...res.data.removed);
          cursor = res.data.next_cursor;
          hasMore = res.data.has_more;
        }
      } catch (e) {
        // Data changed mid-pagination: restart from the cursor this loop started with.
        if (plaidErr(e).error_code === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION' && ++attempt < 3) continue;
        throw e;
      }

      tx(() => {
        for (const r of removed) run('DELETE FROM transactions WHERE transaction_id = ?', r.transaction_id);
        for (const t of [...added, ...modified]) {
          // pending -> posted arrives as remove+add; also drop the pending twin if referenced.
          if (t.pending_transaction_id) run('DELETE FROM transactions WHERE transaction_id = ?', t.pending_transaction_id);
          run(
            `INSERT INTO transactions (transaction_id,account_id,item_id,date,name,merchant_name,amount,pfc_primary,pfc_detailed,pfc_confidence,pending,pending_transaction_id)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(transaction_id) DO UPDATE SET account_id=excluded.account_id,date=excluded.date,name=excluded.name,
               merchant_name=excluded.merchant_name,amount=excluded.amount,pfc_primary=excluded.pfc_primary,
               pfc_detailed=excluded.pfc_detailed,pfc_confidence=excluded.pfc_confidence,pending=excluded.pending,
               pending_transaction_id=excluded.pending_transaction_id`,
            t.transaction_id, t.account_id, itemId, t.date, t.name ?? null, t.merchant_name ?? null, t.amount,
            t.personal_finance_category?.primary ?? null, t.personal_finance_category?.detailed ?? null,
            t.personal_finance_category?.confidence_level ?? null, t.pending ? 1 : 0, t.pending_transaction_id ?? null,
          );
        }
        run(`UPDATE items SET cursor = ?, status = 'ok', last_synced_at = datetime('now') WHERE item_id = ?`, cursor ?? null, itemId);
      });
      await refreshAccounts(itemId);
      return {
        item_id: itemId, ok: true, added: added.length, modified: modified.length, removed: removed.length,
        note: !startCursor && added.length === 0 ? 'History is still importing; refresh again in a minute.' : undefined,
      };
    }
  } catch (e) {
    const p = plaidErr(e);
    if (p.error_code === 'ITEM_LOGIN_REQUIRED') run(`UPDATE items SET status = 'login_required' WHERE item_id = ?`, itemId);
    console.error('sync failed', itemId, p.error_type, p.error_code, p.request_id);
    return { item_id: itemId, ok: false, error_code: p.error_code, note: p.display_message ?? p.message ?? p.error_code };
  }
}

/** Credit-card liabilities (APRs, due dates). Only called for Items that have credit accounts. */
export async function refreshLiabilities(itemId: string): Promise<string | null> {
  const hasCredit = get<{ n: number }>(`SELECT COUNT(*) n FROM accounts WHERE item_id = ? AND type = 'credit'`, itemId);
  if (!hasCredit || hasCredit.n === 0) return null;
  try {
    const res = await withRetry(() => plaid().liabilitiesGet({ access_token: accessToken(itemId) }));
    const credit = res.data.liabilities.credit ?? [];
    tx(() => {
      for (const c of credit) {
        if (!c.account_id) continue;
        run(
          `INSERT INTO credit_liabilities (account_id,aprs,is_overdue,last_payment_amount,last_payment_date,last_statement_balance,last_statement_issue_date,minimum_payment_amount,next_payment_due_date,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,datetime('now'))
           ON CONFLICT(account_id) DO UPDATE SET aprs=excluded.aprs,is_overdue=excluded.is_overdue,last_payment_amount=excluded.last_payment_amount,
             last_payment_date=excluded.last_payment_date,last_statement_balance=excluded.last_statement_balance,
             last_statement_issue_date=excluded.last_statement_issue_date,minimum_payment_amount=excluded.minimum_payment_amount,
             next_payment_due_date=excluded.next_payment_due_date,updated_at=datetime('now')`,
          c.account_id, JSON.stringify(c.aprs ?? []), c.is_overdue == null ? null : c.is_overdue ? 1 : 0,
          c.last_payment_amount ?? null, c.last_payment_date ?? null, c.last_statement_balance ?? null,
          c.last_statement_issue_date ?? null, c.minimum_payment_amount ?? null, c.next_payment_due_date ?? null,
        );
      }
    });
    return null;
  } catch (e) {
    const p = plaidErr(e);
    console.error('liabilities failed', itemId, p.error_type, p.error_code, p.request_id);
    if (['NO_LIABILITY_ACCOUNTS', 'PRODUCT_NOT_READY'].includes(p.error_code)) return null;
    return p.error_code;
  }
}

/**
 * Holdings for Items with investment accounts (401k, brokerage, IRA, HSA). Needs the Investments product on the Item,
 * which an existing Item only has after the user re-consents in Link. Records why when it can't read them so the UI can say so.
 */
export async function refreshInvestments(itemId: string): Promise<string | null> {
  const has = get<{ n: number }>(`SELECT COUNT(*) n FROM accounts WHERE item_id = ? AND type = 'investment'`, itemId);
  if (!has || has.n === 0) return null;
  const setState = (state: string) =>
    run(`INSERT INTO holdings_status (item_id,state,updated_at) VALUES (?,?,datetime('now')) ON CONFLICT(item_id) DO UPDATE SET state=excluded.state,updated_at=excluded.updated_at`, itemId, state);
  try {
    const res = await withRetry(() => plaid().investmentsHoldingsGet({ access_token: accessToken(itemId) }));
    const sec = new Map(res.data.securities.map((s) => [s.security_id, s]));
    tx(() => {
      run(`DELETE FROM holdings WHERE account_id IN (SELECT account_id FROM accounts WHERE item_id = ?)`, itemId);
      for (const h of res.data.holdings) {
        const s = sec.get(h.security_id);
        run(
          `INSERT INTO holdings (account_id,security_id,name,ticker,security_type,is_cash,quantity,price,value,cost_basis,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))
           ON CONFLICT(account_id,security_id) DO UPDATE SET name=excluded.name,ticker=excluded.ticker,security_type=excluded.security_type,
             is_cash=excluded.is_cash,quantity=excluded.quantity,price=excluded.price,value=excluded.value,cost_basis=excluded.cost_basis,updated_at=excluded.updated_at`,
          h.account_id, h.security_id, s?.name ?? null, s?.ticker_symbol ?? null, s?.type ? String(s.type) : null,
          s?.is_cash_equivalent ? 1 : 0, h.quantity, h.institution_price ?? null, h.institution_value, h.cost_basis ?? null,
        );
      }
      // One snapshot per holding per day, so per-security value history builds up from here.
      for (const h of res.data.holdings) {
        run(
          `INSERT INTO holdings_history (date,account_id,security_id,quantity,price,value) VALUES (date('now','localtime'),?,?,?,?,?)
           ON CONFLICT(date,account_id,security_id) DO UPDATE SET quantity=excluded.quantity,price=excluded.price,value=excluded.value`,
          h.account_id, h.security_id, h.quantity, h.institution_price ?? null, h.institution_value,
        );
      }
      setState('ok');
    });
    return null;
  } catch (e) {
    const p = plaidErr(e);
    console.error('investments failed', itemId, p.error_type, p.error_code, p.request_id);
    if (['ADDITIONAL_CONSENT_REQUIRED', 'INVALID_PRODUCT', 'PRODUCTS_NOT_SUPPORTED'].includes(p.error_code)) { setState('consent'); return null; }
    if (['PRODUCT_NOT_READY', 'NO_INVESTMENT_ACCOUNTS'].includes(p.error_code)) return null;
    return p.error_code;
  }
}

/**
 * Investment transactions (buys, sells, dividends, contributions, fees) for the last two years.
 * Upserts by id, so it is safe to re-run on every sync. Same consent rules as holdings.
 */
export async function refreshInvestmentTransactions(itemId: string): Promise<string | null> {
  const has = get<{ n: number }>(`SELECT COUNT(*) n FROM accounts WHERE item_id = ? AND type = 'investment'`, itemId);
  if (!has || has.n === 0) return null;
  const start = new Date(Date.now() - 730 * 86400000).toISOString().slice(0, 10);
  const end = new Date().toISOString().slice(0, 10);
  try {
    const rows: { t: InvestmentTransaction; sec?: Security }[] = [];
    let offset = 0, total = 0;
    do {
      const token = accessToken(itemId);
      const res = await withRetry(() => plaid().investmentsTransactionsGet({ access_token: token, start_date: start, end_date: end, options: { count: 500, offset } }));
      const sec = new Map(res.data.securities.map((s) => [s.security_id, s]));
      for (const t of res.data.investment_transactions) rows.push({ t, sec: t.security_id ? sec.get(t.security_id) : undefined });
      total = res.data.total_investment_transactions;
      offset += res.data.investment_transactions.length;
      if (res.data.investment_transactions.length === 0) break;
    } while (offset < total);
    tx(() => {
      for (const { t, sec } of rows) {
        run(
          `INSERT INTO inv_transactions (investment_transaction_id,account_id,security_id,date,name,ticker,security_name,type,subtype,quantity,price,amount,fees)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(investment_transaction_id) DO UPDATE SET account_id=excluded.account_id,security_id=excluded.security_id,date=excluded.date,name=excluded.name,
             ticker=excluded.ticker,security_name=excluded.security_name,type=excluded.type,subtype=excluded.subtype,quantity=excluded.quantity,
             price=excluded.price,amount=excluded.amount,fees=excluded.fees`,
          t.investment_transaction_id, t.account_id, t.security_id ?? null, t.date, t.name, sec?.ticker_symbol ?? null, sec?.name ?? null,
          String(t.type), String(t.subtype), t.quantity ?? null, t.price ?? null, t.amount, t.fees ?? null,
        );
      }
    });
    return null;
  } catch (e) {
    const p = plaidErr(e);
    console.error('investment transactions failed', itemId, p.error_type, p.error_code, p.request_id);
    if (['ADDITIONAL_CONSENT_REQUIRED', 'INVALID_PRODUCT', 'PRODUCTS_NOT_SUPPORTED', 'PRODUCT_NOT_READY', 'NO_INVESTMENT_ACCOUNTS'].includes(p.error_code)) return null;
    return p.error_code;
  }
}

export async function syncAll(): Promise<SyncResult[]> {
  const items = all<ItemRow>('SELECT * FROM items');
  const out: SyncResult[] = [];
  for (const it of items) {
    // Serialize per Item; skip Items that need the user to re-authenticate.
    if (it.status === 'login_required') { out.push({ item_id: it.item_id, ok: false, error_code: 'ITEM_LOGIN_REQUIRED', note: 'Reconnect required' }); continue; }
    const r = await syncTransactions(it.item_id);
    if (r.ok) {
      const le = await refreshLiabilities(it.item_id);
      if (le) r.note = `Liabilities: ${le}`;
      const ie = await refreshInvestments(it.item_id);
      if (ie) r.note = `${r.note ? r.note + '; ' : ''}Investments: ${ie}`;
      const ite = await refreshInvestmentTransactions(it.item_id);
      if (ite) r.note = `${r.note ? r.note + '; ' : ''}Investment activity: ${ite}`;
    }
    out.push(r);
  }
  return out;
}
