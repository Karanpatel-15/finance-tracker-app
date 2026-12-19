// First-time setup: creates .env from .env.example and fills in DATA_ENCRYPTION_KEY.
// Never prints secrets. Plaid keys are pasted in by you, in your editor.
import { existsSync, copyFileSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

if (!existsSync('.env')) { copyFileSync('.env.example', '.env'); console.log('Created .env from .env.example'); }
let env = readFileSync('.env', 'utf8');
if (/^DATA_ENCRYPTION_KEY=\s*$/m.test(env)) {
  env = env.replace(/^DATA_ENCRYPTION_KEY=\s*$/m, `DATA_ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`);
  writeFileSync('.env', env);
  console.log('Generated DATA_ENCRYPTION_KEY (stored in .env, not shown). Back it up.');
}
chmodSync('.env', 0o600);
const missing = ['PLAID_CLIENT_ID', 'PLAID_SANDBOX_SECRET'].filter((k) => new RegExp(`^${k}=\\s*$`, 'm').test(env));
if (missing.length) console.log(`\nNext: open .env and fill in ${missing.join(' and ')} from https://dashboard.plaid.com/developers/keys`);
else console.log('\n.env looks complete. Run: npm run dev');
