// One-off data prep: builds src/data/countries.json and public/geo/world.json
// from the `world-countries` and `world-atlas` packages.
// Usage: node scripts/prep_countries.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const all = require('world-countries');
const atlas = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));

const EXTRA = ['VAT', 'PSE', 'UNK', 'TWN'];
const list = all.filter((c) => c.unMember || EXTRA.includes(c.cca3));

// Friendlier display names / capitals where the source data is awkward.
const NAME_FIX = {
  UNK: 'Kosovo', PSE: 'Palestine', VAT: 'Vatican City', COD: 'DR Congo', COG: 'Republic of the Congo',
  CIV: 'Ivory Coast', CZE: 'Czechia', MMR: 'Myanmar', SWZ: 'Eswatini', CPV: 'Cape Verde',
  TLS: 'Timor-Leste', MKD: 'North Macedonia', FSM: 'Micronesia', STP: 'São Tomé and Príncipe',
};
const CAPITAL_FIX = {
  BOL: ['Sucre', 'La Paz'], USA: ['Washington, D.C.'], MYS: ['Kuala Lumpur'], NLD: ['Amsterdam'],
  LKA: ['Sri Jayawardenepura Kotte', 'Colombo'], PSE: ['Ramallah', 'East Jerusalem'], CIV: ['Yamoussoukro'],
  BEN: ['Porto-Novo'], SWZ: ['Mbabane', 'Lobamba'], NRU: ['Yaren'], CHE: ['Bern'], KOR: ['Seoul'],
  KAZ: ['Astana'], MNE: ['Podgorica'],
};

const EXTRA_ALIASES = {
  USA: ['US', 'America', 'United States of America'], GBR: ['UK', 'Britain', 'Great Britain'], ARE: ['UAE'], COD: ['DRC', 'Congo-Kinshasa'],
  COG: ['Congo', 'Congo-Brazzaville'], CZE: ['Czech Republic'], MMR: ['Burma'], SWZ: ['Swaziland'], TLS: ['East Timor'],
  MKD: ['Macedonia'], CIV: ["Côte d'Ivoire"], NLD: ['Holland'], KOR: ['South Korea'], PRK: ['North Korea'], VAT: ['Holy See', 'Vatican'],
  TUR: ['Türkiye'], CPV: ['Cabo Verde'], RUS: ['Russia'],
};

function continentOf(c) {
  if (c.region === 'Americas') return c.subregion === 'South America' ? 'South America' : 'North America';
  if (c.region === 'Antarctic') return 'Oceania';
  return c.region; // Africa, Asia, Europe, Oceania
}

const countries = list
  .map((c) => {
    const name = NAME_FIX[c.cca3] ?? c.name.common;
    const aliases = Array.from(
      new Set([c.name.common, c.name.official, ...c.altSpellings.filter((s) => s.length >= 3), ...(EXTRA_ALIASES[c.cca3] ?? [])].filter((n) => n && n !== name)),
    );
    return {
      id: c.cca3,
      iso2: c.cca2.toLowerCase(),
      name,
      aliases,
      capitals: CAPITAL_FIX[c.cca3] ?? c.capital,
      continent: continentOf(c),
      subregion: c.subregion,
      latlng: c.latlng,
      area: c.area,
      borders: c.borders.filter((b) => list.some((x) => x.cca3 === b)),
      landlocked: c.landlocked,
      languages: Object.values(c.languages ?? {}),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/countries.json', JSON.stringify(countries, null, 1));

// Re-key world-atlas geometries by ISO alpha-3 so the app can match them directly.
const byNum = new Map(list.filter((c) => c.ccn3).map((c) => [c.ccn3, c.cca3]));
const byName = new Map(list.map((c) => [c.name.common, c.cca3]));
const atlasNameFix = { Kosovo: 'UNK', 'N. Cyprus': null, Somaliland: null };
let matched = 0;
for (const g of atlas.objects.countries.geometries) {
  const nm = g.properties?.name;
  let id = byNum.get(g.id) ?? byName.get(nm);
  if (nm in atlasNameFix) id = atlasNameFix[nm];
  g.id = id ?? `x-${g.id ?? nm}`;
  if (id) matched++;
}
delete atlas.objects.land;
mkdirSync('public/geo', { recursive: true });
writeFileSync('public/geo/world.json', JSON.stringify(atlas));
const ids = new Set(atlas.objects.countries.geometries.map((g) => g.id));
console.log('countries', countries.length, 'matched shapes', matched);
console.log('countries without shapes:', countries.filter((c) => !ids.has(c.id)).map((c) => c.name).join(', '));
