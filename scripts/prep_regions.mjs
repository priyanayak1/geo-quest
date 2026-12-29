// Converts GeoAtlas's region maps (atlas-import/public/data/regions/*.json, built by Sebastian from
// Natural Earth admin-1 + us-atlas) into GeoQuest's format:
//   public/geo/<key>.json      TopoJSON, object "units", ISO 3166-2 ids (e.g. BR-SP, AU-NSW, ES-AN)
//   js/data/regionUnits.json   names, aliases, label points and Puerto Rico's "major city" flags
//
// Usage: node scripts/prep_regions.mjs           (re-run only if the source maps change)
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'atlas-import/public/data/regions';
const REGIONS = { BRA: 'br', AUS: 'au', CHN: 'cn', DEU: 'de', ESP: 'es', JPN: 'jp', PRI: 'pr' };

const AU = { CT: 'ACT', NS: 'NSW', NT: 'NT', QL: 'QLD', SA: 'SA', TS: 'TAS', VI: 'VIC', WA: 'WA' };
// GeoAtlas's Spain ids were truncated names, two of which collided ('ES-CASTIL'); key by name instead.
const ES = {
  Andalusia: 'AN', Aragon: 'AR', Asturias: 'AS', 'Balearic Islands': 'IB', 'Basque Country': 'PV', 'Canary Islands': 'CN',
  Cantabria: 'CB', 'Castile and León': 'CL', 'Castilla-La Mancha': 'CM', Catalonia: 'CT', 'Community of Madrid': 'MD',
  Extremadura: 'EX', Galicia: 'GA', 'La Rioja': 'RI', Murcia: 'MC', Navarre: 'NC', 'Valencian Community': 'VC',
};

function isoId(a3, g) {
  const id = String(g.id);
  switch (a3) {
    case 'AUS': return `AU-${AU[id] ?? id}`;
    case 'ESP': {
      const code = ES[g.properties.name];
      if (!code) throw new Error(`No ISO code for Spain unit ${g.properties.name}`);
      return `ES-${code}`;
    }
    case 'BRA': return `BR-${id}`;
    default: return id; // CHN, DEU, JPN, PRI already carry a country prefix
  }
}

const units = {};
for (const [a3, key] of Object.entries(REGIONS)) {
  const topo = JSON.parse(readFileSync(`${SRC}/${a3}.json`, 'utf8'));
  const obj = topo.objects.regions;
  const seen = new Set();
  units[key] = [];
  for (const g of obj.geometries) {
    const id = isoId(a3, g);
    if (seen.has(id)) throw new Error(`Duplicate id ${id} in ${a3}`);
    seen.add(id);
    const p = g.properties;
    const aliases = [...new Set((p.aliases ?? []).filter((a) => a && a !== p.name && a.length > 2))];
    units[key].push({ id, name: p.name, ...(aliases.length ? { aliases } : {}), center: p.center?.map((n) => +n.toFixed(4)), ...(p.major ? { major: true } : {}) });
    g.id = id;
    g.properties = { name: p.name };
  }
  delete topo.objects.regions;
  topo.objects.units = obj;
  writeFileSync(`public/geo/${key}.json`, JSON.stringify(topo));
  units[key].sort((a, b) => a.name.localeCompare(b.name));
  console.log(`${key}: ${units[key].length} units`);
}
const body = Object.entries(units).map(([k, list]) => `  ${JSON.stringify(k)}: [\n${list.map((u) => `    ${JSON.stringify(u)}`).join(',\n')}\n  ]`).join(',\n');
writeFileSync('js/data/regionUnits.json', `{\n${body}\n}\n`);
