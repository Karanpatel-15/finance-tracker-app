import { all } from './db';

export interface CardLiability {
  account_id: string;
  purchase_apr: number | null;
  minimum_payment_amount: number | null;
  next_payment_due_date: string | null;
  last_statement_balance: number | null;
  is_overdue: boolean;
}

export function liabilities(): Record<string, CardLiability> {
  const rows = all<{ account_id: string; aprs: string | null; minimum_payment_amount: number | null; next_payment_due_date: string | null; last_statement_balance: number | null; is_overdue: number | null }>(
    'SELECT * FROM credit_liabilities',
  );
  return Object.fromEntries(rows.map((r) => {
    const aprs = r.aprs ? (JSON.parse(r.aprs) as { apr_type: string; apr_percentage: number }[]) : [];
    return [r.account_id, {
      account_id: r.account_id,
      purchase_apr: aprs.find((a) => a.apr_type === 'purchase_apr')?.apr_percentage ?? null,
      minimum_payment_amount: r.minimum_payment_amount, next_payment_due_date: r.next_payment_due_date,
      last_statement_balance: r.last_statement_balance, is_overdue: !!r.is_overdue,
    }];
  }));
}
