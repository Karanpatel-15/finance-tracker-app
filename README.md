# Finance Tracker

A local, single-user app for tracking **budgets** and **credit card benefits**. It pulls transactions and card details from your banks through [Plaid](https://plaid.com), keeps everything in a SQLite file on your machine, and never sends data anywhere else.

- **Dashboard**: spend this month vs last, net worth, card payments due, benefits about to expire, upcoming recurring charges.
- **Recurring**: subscriptions and repeating bills detected from your history, with the next date for each.
- **Spending**: week / month / quarter / year breakdown by category, income vs spend.
- **Budgets**: monthly spend per category against your limits.
- **Cards**: per-card credits and perks, with periods (monthly, quarterly, semiannual, annual) you can mark used in one click or link to real transactions (for example a $180 StubHub purchase and its $150 statement credit).
- **Transactions**: searchable and sortable, with editable categories.
- **Accounts**: link, refresh and remove banks.

Built with Next.js 16 (App Router), React 19, Tailwind v4 + shadcn/ui, Recharts, TanStack Table, `react-plaid-link`, the Plaid Node SDK (server side only) and `node:sqlite`.

The UI is mobile-first (bottom tab bar, bottom sheets, installable as a home-screen app) and scales up to a sidebar layout on desktop.

> This is a personal tool, not a hosted product. There is no login. Run it on your own machine only.

## Requirements

- **Node 24 or newer** (uses the built-in `node:sqlite`)
- A free [Plaid account](https://dashboard.plaid.com/signup) (Sandbox works immediately; real banks need Production access)

## Setup

```bash
git clone <your-repo-url> finance-tracker
cd finance-tracker
npm install
npm run setup        # creates .env and generates DATA_ENCRYPTION_KEY
```

Open `.env` and paste `PLAID_CLIENT_ID` and `PLAID_SANDBOX_SECRET` from <https://dashboard.plaid.com/developers/keys>, then:

```bash
npm run dev          # http://127.0.0.1:3000
```

Go to **Accounts → Add account**. In Sandbox, pick any bank and sign in with `user_good` / `pass_good` (or `user_transactions_dynamic` / `pass_good` for lots of transactions).

## Environment files

| File | Committed | Purpose |
| --- | --- | --- |
| `.env.example` | yes | Template with every variable and no secrets |
| `.env` | **no** | Your real keys. Git-ignored |

Sandbox and Production use **separate secrets** and **separate databases** (`data/finance.db` and `data/finance.production.db`), so test data never mixes with real data. Switch with `PLAID_ENV` and restart.

## Going to real banks

1. Get Production access in the Plaid dashboard and paste `PLAID_PRODUCTION_SECRET` into `.env`.
2. Set `PLAID_ENV=production`.
3. Chase and Capital One use OAuth, which needs an **HTTPS redirect URI** registered in the Plaid dashboard and set as `PLAID_REDIRECT_URI`.
4. Run it the stable way:

```bash
npm run build
npm start            # http://127.0.0.1:3000
```

After code changes, rebuild and restart. Editing `.env` or a benefits file only needs a restart.

Plaid pricing and free limits depend on when your team was created; see [Can I use Plaid for free?](https://support.plaid.com/hc/en-us/articles/16194695660311-Can-I-use-Plaid-for-free).

## Card benefits

Each card is one JSON file in `data/benefits/`. Copy `data/benefits/_template.json`, rename it, and edit. Files starting with `_` are ignored. Supported benefit types: `credit`, `perk`, `earning`, `welcome_bonus`. Reset rules: `monthly`, `quarterly`, `semiannual`, `calendar_year`, `anniversary` (needs the card's open date), `once`.

The files shipped here were checked against issuer pages on 2026-12-18 and **will go stale**. Treat the dollar amounts as a starting point and verify them against your own card agreement (`last_verified` drives a warning in the app). `capital-one-venture-x.json` is only partly verified.

Optional card art: drop `public/cards/<card_key>.png` next to a benefits file and it appears on the Cards page. Artwork is not included in the repo because it belongs to the card issuers.

## Your data and backups

Everything you enter lives in `data/*.db` (SQLite) and is git-ignored. Plaid access tokens are encrypted with `DATA_ENCRYPTION_KEY`.

**Back up the whole `data/` folder (including the `-wal` and `-shm` files) and your `.env`.** If you lose `DATA_ENCRYPTION_KEY`, saved bank connections cannot be decrypted and you would need to relink every bank.

## Security notes

- Plaid secrets and access tokens stay on the server (route handlers); the browser only sees short-lived Link tokens.
- Bind address is `127.0.0.1`. Do not expose this app to a network: it has no authentication.
- Never commit `.env` or `data/*.db`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run setup` | Create `.env` and generate the encryption key |
| `npm run dev` | Development server with hot reload |
| `npm run dev:lan` | Same, but reachable from your phone on the same Wi-Fi, and prints the address to open (no login, so use Sandbox data only, on a network you trust) |
| `npm run build` / `npm start` | Production build and server |
| `npm run start:lan` | The production server reachable from your phone; prints the address to open (run `npm run build` first). It shows whatever data `PLAID_ENV` points at with no login, so on Production anyone on your Wi-Fi can see your real accounts |
| `npm run typecheck` | TypeScript check |

## Visual and UX tests

```bash
npm run e2e          # builds into .next-e2e, seeds a throwaway fixture database, runs on :3100
npm run e2e:report   # groups any findings by rule
```

Playwright opens every page and the main interactions (mark used, link transactions dialog, period strip, collapse a card, spending periods, transaction search, recurring hide) at phone, tablet and desktop sizes. Screenshots land in `screenshots/<size>/`. Each page is also checked against the UI/UX rules: no horizontal scroll, nothing hidden behind the tab bar, accessible names on controls, one `h1`, 4.5:1 text contrast, 44px touch targets on phones, 12px minimum text, and the right navigation for the width. It never touches your dev server or real data.

## Known limits

- Sync is by button and on page open (no webhooks, since there is no public URL).
- Capital One shares roughly 90 days of history.
- Transaction matching for benefits is heuristic; always check the review dialog.

Plaid integration notes live in [PLAID_PLAN.md](PLAID_PLAN.md).
