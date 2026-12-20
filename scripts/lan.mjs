// Runs Next on every network interface and prints the address to open on your phone.
// Usage: node scripts/lan.mjs dev|start
// Next itself only prints "0.0.0.0" when bound to all interfaces, which is not something you can open.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';

const mode = process.argv[2] === 'start' ? 'start' : 'dev';
const port = process.env.PORT || '3000';
const urls = Object.values(networkInterfaces()).flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal)
  .map((n) => `http://${n.address}:${port}`);

// Only PLAID_ENV is read from .env, to warn when real accounts would be exposed. Nothing else is read or printed.
let env = process.env.PLAID_ENV;
if (!env) {
  try { env = readFileSync('.env', 'utf8').match(/^\s*PLAID_ENV\s*=\s*(\S+)/m)?.[1]; } catch { /* no .env yet */ }
}
const live = String(env ?? '').replace(/['"]/g, '') === 'production';

const line = '─'.repeat(58);
console.log(`\n${line}\n  Open on your phone (same Wi-Fi):\n`);
for (const u of urls.length ? urls : ['(no network connection found)']) console.log(`    ${u}`);
console.log(`\n  On this computer: http://127.0.0.1:${port}`);
if (live) console.log('\n  ⚠  PLAID_ENV=production: this shows your REAL accounts to\n     anyone on this network, with no login. Use a network you trust.');
console.log(`${line}\n`);

const child = spawn(process.execPath, [new URL(import.meta.resolve('next/dist/bin/next')).pathname, mode, '-H', '0.0.0.0', '-p', port], { stdio: 'inherit' });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill(s));
child.on('exit', (code) => process.exit(code ?? 0));
