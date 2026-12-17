import raw from './countries.json';

export type Continent = 'Africa' | 'Asia' | 'Europe' | 'North America' | 'South America' | 'Oceania';

export const CONTINENTS: Continent[] = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];

export const CONTINENT_META: Record<Continent, { emoji: string; color: string }> = {
  Africa: { emoji: '🦁', color: '#f59e0b' },
  Asia: { emoji: '🐼', color: '#ef4444' },
  Europe: { emoji: '🏰', color: '#6366f1' },
  'North America': { emoji: '🦅', color: '#10b981' },
  'South America': { emoji: '🦜', color: '#22c55e' },
  Oceania: { emoji: '🐨', color: '#06b6d4' },
};

export interface Country {
  id: string; // ISO alpha-3
  iso2: string;
  name: string;
  aliases: string[];
  capitals: string[];
  continent: Continent;
  subregion: string;
  latlng: [number, number];
  area: number;
  borders: string[];
  landlocked: boolean;
  languages: string[];
}

/** Extra accepted spellings for capitals (the first listed capital is the "display" answer). */
const CAPITAL_ALIASES: Record<string, string[]> = {
  'Washington, D.C.': ['Washington', 'Washington DC'],
  'Mexico City': ['Ciudad de Mexico', 'CDMX'],
  Kyiv: ['Kiev'],
  'Nur-Sultan': ['Astana'],
  Astana: ['Nur-Sultan'],
  'New Delhi': ['Delhi'],
  'Sri Jayawardenepura Kotte': ['Kotte'],
  'Nuku\u02bbalofa': ['Nukualofa'],
  "Nuku'alofa": ['Nukualofa'],
  'City of Victoria': ['Victoria'],
  'Vatican City': ['Vatican'],
  'Kuwait City': ['Kuwait'],
  'Panama City': ['Panama'],
  'Guatemala City': ['Guatemala'],
  'Port Moresby': ['Moresby'],
  Yamoussoukro: [],
  Naypyidaw: ['Nay Pyi Taw', 'Naypyitaw'],
  Ulaanbaatar: ['Ulan Bator'],
  'São Tomé': ['Sao Tome'],
  Beijing: ['Peking'],
  Bern: ['Berne'],
  Praia: [],
};

export const COUNTRIES: Country[] = (raw as unknown as Country[]).map((c) => ({ ...c }));

export const COUNTRY_BY_ID = new Map(COUNTRIES.map((c) => [c.id, c]));

export function capitalAliases(capital: string): string[] {
  return CAPITAL_ALIASES[capital] ?? [];
}

/** Every accepted answer string for a country's capital. */
export function acceptedCapitals(c: Country): string[] {
  return c.capitals.flatMap((cap) => [cap, ...capitalAliases(cap)]);
}

/** Every accepted answer string for a country's name. */
export function acceptedNames(c: Country): string[] {
  return [c.name, ...c.aliases];
}

export function countriesIn(scope: Continent | 'World'): Country[] {
  return scope === 'World' ? COUNTRIES : COUNTRIES.filter((c) => c.continent === scope);
}

/** Rough 0-100 "how well-known is this country" score, used by Krillion rarity scoring. */
const FAMOUS: Record<string, number> = {
  USA: 99, CHN: 98, IND: 97, BRA: 96, RUS: 97, JPN: 96, GBR: 97, FRA: 98, DEU: 97, ITA: 96, CAN: 97, MEX: 96,
  AUS: 96, ESP: 95, EGY: 90, ZAF: 85, ARG: 85, KOR: 82, TUR: 80, GRC: 82, NGA: 70, KEN: 72, IRL: 75, SWE: 74,
  NOR: 72, CHE: 75, NLD: 74, PRT: 75, POL: 70, UKR: 75, ISR: 72, SAU: 72, IRN: 72, IRQ: 70, PAK: 72, AFG: 68,
  THA: 72, VNM: 70, IDN: 70, PHL: 68, NZL: 75, CUB: 72, JAM: 68, COL: 72, PER: 70, CHL: 72, VEN: 65, MAR: 65,
  ETH: 60, BEL: 65, AUT: 62, DNK: 65, FIN: 62, ISL: 60, PRK: 65, SGP: 62, MYS: 58, NPL: 58, BGD: 55, LKA: 55,
  ARE: 60, QAT: 55, KWT: 50, SYR: 58, LBN: 52, JOR: 52, HUN: 55, CZE: 55, ROU: 52, BGR: 45, HRV: 50, SRB: 45,
  DZA: 48, LBY: 50, TUN: 48, SDN: 50, GHA: 52, TZA: 48, UGA: 45, MDG: 52, ECU: 55, BOL: 50, URY: 45, PRY: 40,
  PAN: 52, CRI: 52, HTI: 50, DOM: 48, MNG: 50, KAZ: 48, TWN: 55, BHS: 45, MCO: 50, VAT: 55, ZWE: 45, COD: 50,
};

export function fameOf(c: Country): number {
  const areaScore = Math.max(0, Math.min(55, Math.log10(Math.max(c.area, 1)) * 9 - 10));
  return Math.round(Math.max(FAMOUS[c.id] ?? 0, areaScore));
}
