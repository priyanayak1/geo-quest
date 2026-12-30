/**
 * Fetch 12 months of English Wikipedia pageviews for each country in js/data/countries.json
 * and write log-scaled 0-100 fame scores to js/data/krillionFame.json.
 *
 * Usage: node scripts/prep_fame.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COUNTRIES_PATH = path.join(ROOT, 'js/data/countries.json');
const OUT_PATH = path.join(ROOT, 'js/data/krillionFame.json');

const WIKI_TITLES = {
  CIV: 'Ivory Coast',
  COD: 'Democratic Republic of the Congo',
  COG: 'Republic of the Congo',
  CPV: 'Cape Verde',
  CZE: 'Czech Republic',
  FSM: 'Federated States of Micronesia',
  GEO: 'Georgia (country)',
  GMB: 'The Gambia',
  IRL: 'Republic of Ireland',
  MKD: 'North Macedonia',
  MMR: 'Myanmar',
  PSE: 'State of Palestine',
  STP: 'São Tomé and Príncipe',
  SWZ: 'Eswatini',
  TLS: 'Timor-Leste',
  TUR: 'Turkey',
  TWN: 'Taiwan',
  USA: 'United States',
  VAT: 'Vatican City',
};

const HAND_OVERRIDES = {
  USA: 100,
  GBR: 97,
  FRA: 96,
  JPN: 95,
  CHN: 96,
  IND: 96,
  DEU: 94,
  ITA: 94,
  ESP: 92,
  BRA: 92,
  CAN: 93,
  AUS: 92,
  MEX: 91,
  RUS: 94,
};

const UA = 'GeoQuest/1.0 (https://github.com/priyanayak1/geo-quest; geography learning game)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchViews(title) {
  const encoded = encodeURIComponent(title.replace(/ /g, '_'));
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encoded}/monthly/20250101/20251201`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(500 * (attempt + 1));
      continue;
    }
    if (!res.ok) return null;
    const data = await res.json();
    const total = (data.items ?? []).reduce((s, it) => s + (it.views ?? 0), 0);
    return total;
  }
  return null;
}

async function main() {
  const countries = JSON.parse(await fs.readFile(COUNTRIES_PATH, 'utf8'));
  const rawViews = {};
  let ok = 0;

  for (let i = 0; i < countries.length; i += 6) {
    const batch = countries.slice(i, i + 6);
    await Promise.all(batch.map(async (c) => {
      const title = WIKI_TITLES[c.id] ?? c.name;
      const v = await fetchViews(title);
      if (v && v > 0) {
        rawViews[c.id] = v;
        ok++;
      }
    }));
    await sleep(150);
  }

  const logs = Object.values(rawViews).map((v) => Math.log10(v));
  const minLog = Math.min(...logs);
  const maxLog = Math.max(...logs);

  const out = {};
  for (const c of countries) {
    if (c.id in HAND_OVERRIDES) {
      out[c.id] = HAND_OVERRIDES[c.id];
    } else if (rawViews[c.id]) {
      const norm = maxLog === minLog ? 0.5 : (Math.log10(rawViews[c.id]) - minLog) / (maxLog - minLog);
      out[c.id] = Math.max(5, Math.min(99, Math.round(5 + norm * 93)));
    } else {
      // Fallback if a single article missed
      out[c.id] = 35;
    }
  }

  const lines = Object.keys(out).sort().map((k) => `  "${k}": ${out[k]}`);
  await fs.writeFile(OUT_PATH, `{\n${lines.join(',\n')}\n}\n`);
  console.log(`Wrote ${Object.keys(out).length} fame scores (${ok} fetched from Wikipedia) to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
