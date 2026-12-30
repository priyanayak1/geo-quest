// Themed country packs, ported from GeoAtlas (Sebastian Caballero).
// Used as a scope filter alongside the continents in Capitals, Flags, Map and Fill-In.
import { COUNTRIES, COUNTRY_BY_ID, countriesIn } from './countries.js';

const PACK_IDS = {
  spanish: ['ARG', 'BOL', 'CHL', 'COL', 'CRI', 'CUB', 'DOM', 'ECU', 'SLV', 'GNQ', 'GTM', 'HND', 'MEX', 'NIC', 'PAN', 'PRY', 'PER', 'ESP', 'URY', 'VEN'],
  french: ['BEL', 'BEN', 'BFA', 'BDI', 'CMR', 'CAN', 'CAF', 'TCD', 'COM', 'COG', 'COD', 'CIV', 'DJI', 'GNQ', 'FRA', 'GAB', 'GIN', 'HTI', 'LUX', 'MDG', 'MLI', 'MCO', 'NER', 'RWA', 'SEN', 'SYC', 'CHE', 'TGO', 'VUT'],
  portuguese: ['AGO', 'BRA', 'CPV', 'GNB', 'GNQ', 'MOZ', 'PRT', 'STP', 'TLS'],
  g20: ['ARG', 'AUS', 'BRA', 'CAN', 'CHN', 'FRA', 'DEU', 'IND', 'IDN', 'ITA', 'JPN', 'MEX', 'RUS', 'SAU', 'ZAF', 'KOR', 'TUR', 'GBR', 'USA'],
  nato: ['ALB', 'BEL', 'BGR', 'CAN', 'HRV', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'ISL', 'ITA', 'LVA', 'LTU', 'LUX', 'MNE', 'NLD', 'MKD', 'NOR', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE', 'TUR', 'GBR', 'USA'],
  populous30: ['IND', 'CHN', 'USA', 'IDN', 'PAK', 'NGA', 'BRA', 'BGD', 'RUS', 'ETH', 'MEX', 'JPN', 'EGY', 'PHL', 'COD', 'VNM', 'IRN', 'TUR', 'DEU', 'THA', 'GBR', 'TZA', 'FRA', 'ZAF', 'ITA', 'KEN', 'MMR', 'COL', 'KOR', 'UGA'],
  caribbean: ['ATG', 'BHS', 'BRB', 'CUB', 'DMA', 'DOM', 'GRD', 'HTI', 'JAM', 'KNA', 'LCA', 'VCT', 'TTO'],
  centralAmerica: ['BLZ', 'CRI', 'SLV', 'GTM', 'HND', 'NIC', 'PAN'],
  mediterranean: ['ALB', 'DZA', 'BIH', 'HRV', 'CYP', 'EGY', 'FRA', 'GRC', 'ISR', 'ITA', 'LBN', 'LBY', 'MLT', 'MCO', 'MNE', 'MAR', 'SVN', 'ESP', 'SYR', 'TUN', 'TUR'],
};

const byArea = [...COUNTRIES].filter((c) => c.area > 0).sort((a, b) => b.area - a.area);

/**
 * @typedef {Object} Pack
 * @property {string} key      scope value, e.g. 'pack:nato'
 * @property {string} label
 * @property {string} emoji
 * @property {string[]} ids    ISO-3 country ids
 * @property {[number, number, number, number]} [box]   map framing [west, south, east, north]
 */

/** @type {Pack[]} */
export const PACKS = [
  { key: 'pack:spanish', label: 'Spanish-speaking', emoji: '🇪🇸', ids: PACK_IDS.spanish },
  { key: 'pack:french', label: 'French-speaking', emoji: '🇫🇷', ids: PACK_IDS.french },
  { key: 'pack:portuguese', label: 'Portuguese-speaking', emoji: '🇵🇹', ids: PACK_IDS.portuguese },
  { key: 'pack:g20', label: 'G20', emoji: '💼', ids: PACK_IDS.g20 },
  { key: 'pack:nato', label: 'NATO', emoji: '🛡️', ids: PACK_IDS.nato, box: [-145, 24, 46, 72] },
  { key: 'pack:largest30', label: '30 largest', emoji: '🐘', ids: byArea.slice(0, 30).map((c) => c.id) },
  { key: 'pack:smallest30', label: '30 smallest', emoji: '🐜', ids: byArea.slice(-30).map((c) => c.id) },
  { key: 'pack:populous30', label: '30 most populous', emoji: '👥', ids: PACK_IDS.populous30 },
  { key: 'pack:caribbean', label: 'Caribbean', emoji: '🏝️', ids: PACK_IDS.caribbean, box: [-86, 9, -58, 28] },
  { key: 'pack:central-america', label: 'Central America', emoji: '🌋', ids: PACK_IDS.centralAmerica, box: [-93, 6, -76, 19] },
  { key: 'pack:mediterranean', label: 'Mediterranean', emoji: '⛵', ids: PACK_IDS.mediterranean, box: [-10, 27, 42, 49] },
];

export const PACK_BY_KEY = new Map(PACKS.map((p) => [p.key, p]));
export const isPack = (scope) => PACK_BY_KEY.has(scope);

/** Countries in a pack (unknown ids skipped). */
export function packCountries(key) {
  return (PACK_BY_KEY.get(key)?.ids ?? []).map((id) => COUNTRY_BY_ID.get(id)).filter(Boolean);
}

/** Countries for any scope: 'World', a continent name, or a 'pack:...' key. */
export function countriesForScope(scope) {
  if (isPack(scope)) return packCountries(scope);
  return countriesIn(scope || 'World');
}

/** Human-readable label for any scope. */
export function scopeLabel(scope) {
  if (isPack(scope)) return PACK_BY_KEY.get(scope).label;
  return scope || 'World';
}

/** Chip options for optionGroup: one per pack, with its size. */
export const PACK_OPTIONS = PACKS.map((p) => ({ value: p.key, label: `${p.emoji} ${p.label} · ${p.ids.length}` }));
