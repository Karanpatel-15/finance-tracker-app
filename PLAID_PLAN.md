# PLAID_PLAN.md

## Goal

Personal finance app for tracking budgets and credit card benefits: link bank and credit card accounts, track spending against budgets, track card benefits/credits. (workflow_id: wf_0bd6f6b418e0dfbb)

## Scope

- Products:
  - `transactions` (in Link `products`): spending history for budgets and for matching purchases to card benefits. Uses /transactions/sync (SELECT-001).
  - `liabilities` (in `additional_consented_products`): credit card balances, APRs, due dates. Billed only on first call (SELECT-005, LIAB-007).
- Rejected / deferred:
  - `investments`: not needed for budgets or card benefits. Can be added later via consented slot.
  - Recurring Transactions add-on: add-later candidate for subscriptions/bills (TXN-016).
  - `balance`: no real-time refresh feature; /accounts/get balances come with transactions.
  - `auth`, `identity`, transfer: no money movement, no verification needs.
- Platform: web/TypeScript (Plaid Link web + server SDK)
- Geography: US only
- Environment: sandbox until acceptance passes

## Human tasks

| Task | Why it matters | Where | State |
|------|----------------|-------|-------|
| Register OAuth redirect URI(s) for the app | OAuth banks (e.g. Chase) fail or convert poorly without it | https://dashboard.plaid.com | needs_human |
| (Deferred) Register webhook URL | Not needed for local-only use; sync runs on a manual refresh and on app open | https://dashboard.plaid.com | deferred |
| Provide sandbox client_id/secret via env vars | Required to run the integration | https://dashboard.plaid.com | verified (live sandbox calls succeed) |

Dashboard check: transactions and liabilities are enabled for US in production and sandbox. No redirect URIs or webhooks configured yet.

## Implementation checklist

- [ ] Scaffold Next.js (App Router) + TypeScript app, SQLite via better-sqlite3, runs on localhost only
- [ ] Server: /link/token/create (products: transactions; additional_consented_products: liabilities)
- [ ] Server: public_token exchange, store access_token server-side only
- [ ] Server: /transactions/sync with cursor persistence, triggered by a "Refresh" button and on app open (no webhooks, local only)
- [ ] Server: /liabilities/get after linking
- [ ] Budgets: categories, limits, spend vs budget
- [ ] Card benefits: after linking, read card names from Plaid accounts/liabilities; Claude Code generates a reviewed per-card JSON file in data/benefits/<card>.json (credits, amounts, reset periods, merchant match rules); app matches transactions to benefits and tracks usage/reset
- [ ] Link event/exit logging (link_session_id)

## Acceptance

- Round 0 (before UI rebuild): PASS (agent-reported). Sandbox, two personas. Not exercised: Link UI in a browser, OAuth return, update-mode repair via real Link, modified/removed sync paths.

## Maintenance

This integration is maintained with the Plaid MCP; this file is its durable state. Agents working in this repository: consult build_guidance before modifying any Plaid-touching code, and re-run build_check_acceptance before reporting such a change as working. The acceptance above applies only to the code as it was verified; later changes invalidate it.

## How to test

### Run it
1. `cd finance-tracker && npm install && npm run dev`, open http://127.0.0.1:3000
2. Click "Add a bank or card", pick First Platypus Bank, sign in with `user_good` / `pass_good`.
3. Expect accounts, balances, card APR/due date, recent transactions. Refresh again after a minute if history is still importing.
4. Budgets: set a monthly limit per category. Card benefits: add `data/benefits/<card>.json` (see `_template.json`).

## Decisions made

- Stack: transactions + liabilities (consented add-on); investments skipped (confirmed by user).
- Framework/storage: Next.js + TypeScript + SQLite, local only (delegated to Claude by user).
- Single user, no app auth; bind to localhost; .env and SQLite file gitignored; access tokens stay server-side.
- Card benefits: generated per card by Claude Code into editable JSON files (user-reviewed), not a hosted catalog.
- UI (user-specified): react-plaid-link in a "use client" component; plaid Node SDK server-side only in route handlers; Tailwind + shadcn/ui; Recharts; TanStack Table v8.
- Benefits model v2: types credit | perk | earning | welcome_bonus; resets monthly | quarterly | semiannual | calendar_year | anniversary (needs card open date) | once; files carry last_verified and annual_fee.
- Transaction category edits live in tx_overrides so syncs never overwrite them.
- Money movement: none. Verification: none. Geography: US only.

## Open questions

- None. Awaiting go-ahead to implement.

- After the UI rebuild: Link button (components/connect-button.tsx) was rewritten with the same logic; acceptance NOT re-run yet. Re-run build_check_acceptance after exercising Link in a browser.
