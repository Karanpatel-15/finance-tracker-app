import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Seeds a throwaway fixture database for the e2e run. Runs after the build and before the server starts.
rmSync(resolve('.e2e'), { recursive: true, force: true });
mkdirSync(resolve('.e2e'), { recursive: true });
(async () => {
  process.env.DATABASE_PATH = resolve('.e2e/finance.db');
  const { db, run } = await import('../lib/db.ts');
  db();

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  const ahead = (n) => ago(-n);

  run(`INSERT INTO items (item_id, access_token_enc, institution_id, institution_name, status, last_synced_at) VALUES ('i1','x','ins_1','Chase','ok', datetime('now'))`);
  run(`INSERT INTO items (item_id, access_token_enc, institution_id, institution_name, status, last_synced_at) VALUES ('i2','x','ins_2','Capital One','login_required', datetime('now'))`);
  const acct = (id, item, name, mask, type, sub, bal, limit, key) =>
    run(`INSERT INTO accounts (account_id,item_id,name,official_name,mask,type,subtype,balance_current,credit_limit,iso_currency,card_key) VALUES (?,?,?,?,?,?,?,?,?,'USD',?)`, id, item, name, name, mask, type, sub, bal, limit, key);
  acct('chk', 'i1', 'Total Checking', '0001', 'depository', 'checking', 6240.12, null, null);
  acct('sav', 'i1', 'Savings', '0002', 'depository', 'savings', 18200, null, null);
  acct('csr', 'i1', 'CREDIT CARD', '9427', 'credit', 'credit card', 409, 20000, 'chase-sapphire-reserve');
  acct('flex', 'i1', 'CREDIT CARD', '8856', 'credit', 'credit card', 120.5, 8000, 'chase-freedom-flex');
  acct('vx', 'i2', 'Venture X', '4410', 'credit', 'credit card', 880, 15000, 'capital-one-venture-x');
  for (const [id, d] of [['csr', ago(400)], ['flex', ago(200)], ['vx', ago(120)]]) run('INSERT INTO card_settings (account_id, opened_on) VALUES (?,?)', id, d);
  for (const [id, due, min] of [['csr', ahead(8), 35], ['flex', ahead(11), 25], ['vx', ahead(20), 40]])
    run(`INSERT INTO credit_liabilities (account_id, aprs, minimum_payment_amount, next_payment_due_date, last_statement_balance, is_overdue) VALUES (?,?,?,?,?,0)`, id, JSON.stringify([{ apr_type: 'purchase_apr', apr_percentage: 27.49 }]), min, due, 300);

  // Investments: one item whose holdings we can read, one that still needs the user's consent.
  run(`INSERT INTO items (item_id, access_token_enc, institution_id, institution_name, status, last_synced_at) VALUES ('i3','x','ins_3','Fidelity','ok', datetime('now'))`);
  run(`INSERT INTO items (item_id, access_token_enc, institution_id, institution_name, status, last_synced_at) VALUES ('i4','x','ins_4','Vanguard','ok', datetime('now'))`);
  acct('k401', 'i3', 'Fidelity 401(k)', '1122', 'investment', '401k', 84210.55, null, null);
  acct('brk', 'i3', 'Individual brokerage', '3344', 'investment', 'brokerage', 25100.4, null, null);
  acct('roth', 'i4', 'Roth IRA', '5566', 'investment', 'roth', 9800, null, null);
  run(`INSERT INTO holdings_status (item_id,state) VALUES ('i3','ok')`);
  for (const [a, sid, name, tk, type, cash, q, price, cost] of [
    ['k401', 's1', 'Fidelity 500 Index Fund', 'FXAIX', 'mutual fund', 0, 410.2, 190.5, null],
    ['k401', 's2', 'Fidelity Contrafund', 'FCNTX', 'mutual fund', 0, 450, 17.1, null],
    ['k401', 's3', 'Cash', null, 'cash', 1, 54.1, 1, null],
    ['brk', 's4', 'Apple Inc. with a very long security name that should truncate cleanly', 'AAPL', 'equity', 0, 40, 230, 6000],
    ['brk', 's5', 'Vanguard Total Bond Market ETF', 'BND', 'etf', 0, 100, 72, 7500],
    ['brk', 's6', 'Core cash', 'FDRXX', 'cash', 1, 8900.4, 1, 8900.4],
  ]) run(`INSERT INTO holdings (account_id,security_id,name,ticker,security_type,is_cash,quantity,price,value,cost_basis) VALUES (?,?,?,?,?,?,?,?,?,?)`, a, sid, name, tk, type, cash, q, price, Math.round(q * price * 100) / 100, cost);

  let n = 0;
  const tx = (account, date, name, amount, cat, detailed = '') =>
    run(`INSERT INTO transactions (transaction_id,account_id,item_id,date,name,merchant_name,amount,pfc_primary,pfc_detailed,pending) VALUES (?,?,?,?,?,?,?,?,?,0)`, `t${++n}`, account, account === 'vx' ? 'i2' : 'i1', date, name, name, amount, cat, detailed);

  for (let m = 0; m < 7; m++) {
    const o = m * 30;
    tx('chk', ago(o + 2), 'ACME Payroll', -3800, 'INCOME', 'INCOME_WAGES');
    tx('chk', ago(o + 16), 'ACME Payroll', -3800, 'INCOME', 'INCOME_WAGES');
    tx('chk', ago(o + 1), 'Maple Apartments', 2100, 'RENT_AND_UTILITIES', 'RENT_AND_UTILITIES_RENT');
    tx('csr', ago(o + 5), 'Netflix', 15.49, 'ENTERTAINMENT', 'ENTERTAINMENT_TV_AND_MOVIES');
    tx('csr', ago(o + 9), 'Spotify', 11.99, 'ENTERTAINMENT', 'ENTERTAINMENT_MUSIC_AND_AUDIO');
    tx('flex', ago(o + 12), 'Planet Fitness', 24.99, 'PERSONAL_CARE', 'PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS');
    tx('flex', ago(o + 3), 'Whole Foods', 88 + m * 7, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES');
    tx('flex', ago(o + 10), 'Trader Joes', 64 + m * 3, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_GROCERIES');
    tx('csr', ago(o + 6), 'Chipotle', 14.2 + m, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_RESTAURANT');
    tx('csr', ago(o + 14), 'Shell', 48 + m, 'TRANSPORTATION', 'TRANSPORTATION_GAS');
    tx('vx', ago(o + 7), 'Amazon', 52 + m * 11, 'GENERAL_MERCHANDISE', 'GENERAL_MERCHANDISE_ONLINE_MARKETPLACES');
    tx('csr', ago(o + 11), 'Delta Air Lines', 240 + m * 20, 'TRAVEL', 'TRAVEL_FLIGHTS');
    tx('csr', ago(o + 4), 'DoorDash', 22 + m, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_RESTAURANT');
    tx('csr', ago(o + 8), 'Lyft', 10, 'TRANSPORTATION', 'TRANSPORTATION_TAXIS_AND_RIDE_SHARES');
  }
  tx('csr', ago(20), 'StubHub', 186.67, 'ENTERTAINMENT', 'ENTERTAINMENT_SPORTING_EVENTS_AMUSEMENT_PARKS_AND_MUSEUMS');
  tx('csr', ago(18), 'StubHub credit', -150, 'ENTERTAINMENT', '');
  tx('csr', ago(2), 'Unknown merchant LLC', 33.5, 'UNCATEGORIZED');
  tx('flex', ago(1), 'Corner Cafe with a very long merchant name that should truncate cleanly', 9.75, 'FOOD_AND_DRINK', 'FOOD_AND_DRINK_COFFEE');

  for (let i = 30; i >= 0; i--) {
    const wobble = Math.sin(i / 3) * 250;
    for (const [id, base] of [['chk', 6200], ['sav', 18000], ['csr', 500], ['flex', 150], ['vx', 800]]) run('INSERT INTO balance_history (account_id,date,current) VALUES (?,?,?)', id, ago(i), Math.round(base + wobble * (id === 'sav' ? 0.2 : 1)));
  }
  for (const [cat, lim] of [['FOOD_AND_DRINK', 600], ['TRANSPORTATION', 150], ['ENTERTAINMENT', 100], ['GENERAL_MERCHANDISE', 200]]) run('INSERT INTO budgets (category, monthly_limit) VALUES (?,?)', cat, lim);
})();
