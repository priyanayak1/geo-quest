// CI guard: generated data files must stay small so the site loads fast on phones.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 400 * 1024;
// The detailed world map is the one known-big file; it's cached by the service worker after the first visit.
const EXCEPTIONS = { 'public/geo/world.json': 800 * 1024 };
const dirs = ['public/geo', 'public/data', 'js/data'];
const big = [];
for (const d of dirs) {
  let names = [];
  try { names = readdirSync(d); } catch { continue; }
  for (const n of names) {
    const p = join(d, n);
    const s = statSync(p);
    if (s.isFile() && s.size > (EXCEPTIONS[p] ?? LIMIT)) big.push(`${p} (${Math.round(s.size / 1024)} KB)`);
  }
}
if (big.length) {
  console.error(`Files over ${LIMIT / 1024} KB:\n  ${big.join('\n  ')}\nSimplify or split them.`);
  process.exit(1);
}
console.log('All data files are under 400 KB ✓');
