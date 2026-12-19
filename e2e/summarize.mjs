// Prints the audit findings from the last `npm run e2e`, grouped by rule.
import { existsSync, readFileSync } from 'node:fs';
const f = 'e2e-results/findings.ndjson';
if (!existsSync('e2e-results')) { console.log('No results yet. Run `npm run e2e` first.'); process.exit(0); }
if (!existsSync(f)) { console.log('No findings. Clean.'); process.exit(0); }
const rows = readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const by = new Map();
for (const r of rows) { const k = `${r.severity.toUpperCase()}  ${r.rule}`; by.set(k, [...(by.get(k) ?? []), r]); }
if (!by.size) console.log('No findings. Clean.');
for (const [k, list] of [...by].sort()) {
  console.log(`\n${k}  (${list.length})`);
  const seen = new Set();
  for (const r of list) { const line = `  [${r.project}] ${r.page}: ${r.detail}`; if (!seen.has(line) && seen.size < 12) { seen.add(line); console.log(line); } }
}
