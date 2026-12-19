import { all } from '@/lib/db';
import { CATEGORY_LABELS, categoryLabel } from '@/lib/categories';
import { PageHeader, EmptyState } from '@/components/page-header';
import { TransactionsTable, type TxnRow } from '@/components/transactions-table';
import { SyncButton } from '@/components/sync-button';

export const dynamic = 'force-dynamic';

export default async function Transactions({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const sp = await searchParams;
  const rows = all<{ id: string; date: string; name: string; amount: number; pending: number; account: string; accountId: string; category: string; overridden: number }>(
    `SELECT t.transaction_id id, t.date, COALESCE(t.merchant_name, t.name) name, t.amount, t.pending, a.name account, a.account_id accountId,
            COALESCE(o.category, t.pfc_primary, 'UNCATEGORIZED') category, o.category IS NOT NULL overridden
     FROM transactions t JOIN accounts a ON a.account_id = t.account_id LEFT JOIN tx_overrides o ON o.transaction_id = t.transaction_id
     ORDER BY t.date DESC`,
  );
  const accounts = all<{ id: string; name: string }>('SELECT account_id id, name FROM accounts ORDER BY name').map((a) => ({ id: a.id, name: a.name }));
  const used = new Set(rows.map((r) => r.category));
  const categories = [...new Set([...Object.keys(CATEGORY_LABELS), ...used])].map((value) => ({ value, label: categoryLabel(value) }));
  const data: TxnRow[] = rows.map((r) => ({ ...r, pending: !!r.pending, overridden: !!r.overridden }));

  return (
    <>
      <PageHeader title="Transactions" subtitle="Change a category and every budget updates. Your edits survive syncs." actions={<SyncButton />} />
      {data.length === 0 ? <EmptyState title="No transactions yet">Connect an account and refresh. Large histories can take a minute to import.</EmptyState>
        : <TransactionsTable rows={data} categories={categories} accounts={accounts} initialCategory={sp.category && CATEGORY_LABELS[sp.category] ? sp.category : ''} />}
    </>
  );
}
