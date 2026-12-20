import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS items (
  item_id TEXT PRIMARY KEY,
  access_token_enc TEXT NOT NULL,
  institution_id TEXT,
  institution_name TEXT,
  cursor TEXT,
  status TEXT NOT NULL DEFAULT 'ok',
  last_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS accounts (
  account_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  name TEXT, official_name TEXT, mask TEXT, type TEXT, subtype TEXT,
  balance_current REAL, balance_available REAL, credit_limit REAL, iso_currency TEXT,
  card_key TEXT
);
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  date TEXT NOT NULL,
  name TEXT, merchant_name TEXT,
  amount REAL NOT NULL,
  pfc_primary TEXT, pfc_detailed TEXT, pfc_confidence TEXT,
  pending INTEGER NOT NULL DEFAULT 0,
  pending_transaction_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_txn_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_txn_acct ON transactions(account_id);
CREATE TABLE IF NOT EXISTS credit_liabilities (
  account_id TEXT PRIMARY KEY,
  aprs TEXT,
  is_overdue INTEGER,
  last_payment_amount REAL, last_payment_date TEXT,
  last_statement_balance REAL, last_statement_issue_date TEXT,
  minimum_payment_amount REAL, next_payment_due_date TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS holdings (
  account_id TEXT NOT NULL,
  security_id TEXT NOT NULL,
  name TEXT,
  ticker TEXT,
  security_type TEXT,
  is_cash INTEGER NOT NULL DEFAULT 0,
  quantity REAL NOT NULL,
  price REAL,
  value REAL NOT NULL,
  cost_basis REAL,
  updated_at TEXT,
  PRIMARY KEY (account_id, security_id)
);
CREATE TABLE IF NOT EXISTS inv_transactions (
  investment_transaction_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  security_id TEXT,
  date TEXT NOT NULL,
  name TEXT,
  ticker TEXT,
  security_name TEXT,
  type TEXT,
  subtype TEXT,
  quantity REAL,
  price REAL,
  amount REAL NOT NULL,
  fees REAL
);
CREATE INDEX IF NOT EXISTS idx_inv_tx_date ON inv_transactions (date DESC);
CREATE INDEX IF NOT EXISTS idx_inv_tx_account ON inv_transactions (account_id, date DESC);
CREATE TABLE IF NOT EXISTS holdings_history (
  date TEXT NOT NULL,
  account_id TEXT NOT NULL,
  security_id TEXT NOT NULL,
  quantity REAL NOT NULL,
  price REAL,
  value REAL NOT NULL,
  PRIMARY KEY (date, account_id, security_id)
);
CREATE TABLE IF NOT EXISTS holdings_status (
  item_id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS balance_history (
  account_id TEXT NOT NULL,
  date TEXT NOT NULL,
  current REAL NOT NULL,
  PRIMARY KEY (account_id, date)
);
CREATE TABLE IF NOT EXISTS benefit_links (
  card_key TEXT NOT NULL, benefit_id TEXT NOT NULL, period_key TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  included INTEGER NOT NULL,
  PRIMARY KEY (card_key, benefit_id, period_key, transaction_id)
);
CREATE TABLE IF NOT EXISTS tx_overrides (
  transaction_id TEXT PRIMARY KEY,
  category TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS card_settings (
  account_id TEXT PRIMARY KEY,
  opened_on TEXT
);
CREATE TABLE IF NOT EXISTS recurring_hidden (
  key TEXT PRIMARY KEY
);
CREATE TABLE IF NOT EXISTS budgets (
  category TEXT PRIMARY KEY,
  monthly_limit REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS benefit_overrides (
  card_key TEXT NOT NULL, benefit_id TEXT NOT NULL, period_key TEXT NOT NULL,
  used_amount REAL NOT NULL,
  PRIMARY KEY (card_key, benefit_id, period_key)
);
CREATE TABLE IF NOT EXISTS link_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (datetime('now')),
  link_session_id TEXT, kind TEXT, event_name TEXT,
  institution_id TEXT, error_type TEXT, error_code TEXT, request_id TEXT
);
`;

const g = globalThis as unknown as { __db?: DatabaseSync; __schema?: string };

export function db(): DatabaseSync {
  // The handle is cached across hot reloads, so re-apply the (idempotent) schema whenever it changes.
  if (g.__db) {
    if (g.__schema !== SCHEMA) { g.__db.exec(SCHEMA); g.__schema = SCHEMA; }
    return g.__db;
  }
  const path = resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH || (process.env.PLAID_ENV === 'production' ? './data/finance.production.db' : './data/finance.db'));
  mkdirSync(dirname(path), { recursive: true });
  const d = new DatabaseSync(path);
  d.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  d.exec(SCHEMA);
  g.__db = d;
  g.__schema = SCHEMA;
  return d;
}

export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec('BEGIN');
  try {
    const r = fn();
    d.exec('COMMIT');
    return r;
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

export type Row = Record<string, string | number | null>;
export const all = <T = Row>(sql: string, ...p: (string | number | null)[]) => db().prepare(sql).all(...p) as unknown as T[];
export const get = <T = Row>(sql: string, ...p: (string | number | null)[]) => db().prepare(sql).get(...p) as unknown as T | undefined;
export const run = (sql: string, ...p: (string | number | null)[]) => db().prepare(sql).run(...p);
