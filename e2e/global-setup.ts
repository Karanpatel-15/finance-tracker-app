import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

/** Clears old screenshots and findings. The fixture database is seeded by e2e/seed.mjs inside the webServer command. */
export default async function globalSetup() {
  for (const d of ['screenshots', 'e2e-results']) rmSync(resolve(d), { recursive: true, force: true });
  mkdirSync(resolve('e2e-results'), { recursive: true });
}
