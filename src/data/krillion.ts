import { COUNTRIES, COUNTRY_BY_ID, CONTINENTS, fameOf, capitalAliases, type Country } from './countries';
import { RIVERS } from './rivers';

export type KCategory = 'countries' | 'capitals' | 'borders' | 'rivers' | 'languages' | 'islands';

export const K_CATEGORY_META: Record<KCategory, { emoji: string; color: string }> = {
  countries: { emoji: '🌍', color: '#6366f1' },
  capitals: { emoji: '🏛️', color: '#f59e0b' },
  borders: { emoji: '🧭', color: '#ef4444' },
  rivers: { emoji: '🌊', color: '#0ea5e9' },
  languages: { emoji: '🗣️', color: '#a855f7' },
  islands: { emoji: '🏝️', color: '#10b981' },
};

export interface KAnswer {
  name: string;
  aliases: string[];
  fame: number; // 0 (obscure) .. 100 (everyone says it)
  fact: string;
}

export interface KPrompt {
  id: string;
  category: KCategory;
  text: string;
  answers: KAnswer[];
}

const fmt = new Intl.NumberFormat('en-US');

function countryFact(c: Country): string {
  const bits = [`${c.name} is in ${c.subregion}`, `its capital is ${c.capitals[0]}`, `it covers ${fmt.format(Math.round(c.area))} km²`];
  if (c.landlocked) bits.push('it is landlocked');
  return bits.join(', ') + '.';
}

function countryAnswer(c: Country): KAnswer {
  return { name: c.name, aliases: c.aliases, fame: fameOf(c), fact: countryFact(c) };
}

function capitalAnswer(c: Country): KAnswer[] {
  return c.capitals.map((cap, i) => ({
    name: cap,
    aliases: capitalAliases(cap),
    fame: Math.max(0, fameOf(c) - 8 - i * 20),
    fact: `${cap} is the capital of ${c.name} (${c.subregion}).`,
  }));
}

function ids(list: string[]): Country[] {
  return list.map((id) => {
    const c = COUNTRY_BY_ID.get(id);
    if (!c) throw new Error(`Unknown country id ${id}`);
    return c;
  });
}

const HAND: { id: string; category: KCategory; text: string; countries: string[] }[] = [
  { id: 'islands', category: 'islands', text: 'Name a country that is made up entirely of islands',
    countries: ['JPN', 'GBR', 'IDN', 'PHL', 'NZL', 'ISL', 'MDG', 'LKA', 'CUB', 'JAM', 'IRL', 'CYP', 'MLT', 'BHS', 'BRB', 'FJI', 'MDV', 'MUS', 'SYC', 'CPV', 'STP', 'COM', 'TON', 'WSM', 'KIR', 'TUV', 'NRU', 'MHL', 'FSM', 'PLW', 'VUT', 'SLB', 'TTO', 'ATG', 'DMA', 'GRD', 'KNA', 'LCA', 'VCT', 'SGP', 'BHR', 'TWN'] },
  { id: 'carib-islands', category: 'islands', text: 'Name an island country in the Caribbean',
    countries: ['CUB', 'JAM', 'BHS', 'BRB', 'TTO', 'ATG', 'DMA', 'GRD', 'KNA', 'LCA', 'VCT'] },
  { id: 'pacific-islands', category: 'islands', text: 'Name an island country in the Pacific Ocean',
    countries: ['FJI', 'TON', 'WSM', 'KIR', 'TUV', 'NRU', 'MHL', 'FSM', 'PLW', 'VUT', 'SLB', 'NZL', 'PNG', 'JPN', 'PHL'] },
  { id: 'africa-islands', category: 'islands', text: 'Name an African island country',
    countries: ['MDG', 'MUS', 'SYC', 'CPV', 'STP', 'COM'] },
  { id: 'shared-island', category: 'islands', text: 'Name a country that shares an island with another country',
    countries: ['HTI', 'DOM', 'IRL', 'GBR', 'IDN', 'MYS', 'BRN', 'TLS', 'PNG'] },
  { id: 'equator', category: 'countries', text: 'Name a country the Equator passes through',
    countries: ['ECU', 'COL', 'BRA', 'STP', 'GAB', 'COG', 'COD', 'UGA', 'KEN', 'SOM', 'MDV', 'IDN', 'KIR'] },
  { id: 'andes', category: 'countries', text: 'Name a country the Andes mountains run through',
    countries: ['ARG', 'CHL', 'PER', 'BOL', 'ECU', 'COL', 'VEN'] },
  { id: 'himalayas', category: 'countries', text: 'Name a country with part of the Himalayas',
    countries: ['NPL', 'IND', 'CHN', 'BTN', 'PAK'] },
  { id: 'alps', category: 'countries', text: 'Name a country with part of the Alps',
    countries: ['CHE', 'AUT', 'ITA', 'FRA', 'DEU', 'SVN', 'LIE', 'MCO'] },
  { id: 'sahara', category: 'countries', text: 'Name a country with part of the Sahara Desert',
    countries: ['EGY', 'LBY', 'DZA', 'MAR', 'TUN', 'MRT', 'MLI', 'NER', 'TCD', 'SDN', 'ESH'].filter((x) => x !== 'ESH') },
  { id: 'caspian', category: 'borders', text: 'Name a country with a Caspian Sea coastline',
    countries: ['RUS', 'KAZ', 'TKM', 'IRN', 'AZE'] },
  { id: 'med', category: 'borders', text: 'Name a country with a Mediterranean Sea coastline',
    countries: ['ESP', 'FRA', 'MCO', 'ITA', 'MLT', 'SVN', 'HRV', 'BIH', 'MNE', 'ALB', 'GRC', 'TUR', 'CYP', 'SYR', 'LBN', 'ISR', 'PSE', 'EGY', 'LBY', 'TUN', 'DZA', 'MAR'] },
  { id: 'baltic', category: 'borders', text: 'Name a country with a Baltic Sea coastline',
    countries: ['SWE', 'FIN', 'RUS', 'EST', 'LVA', 'LTU', 'POL', 'DEU', 'DNK'] },
  { id: 'black-sea', category: 'borders', text: 'Name a country with a Black Sea coastline',
    countries: ['TUR', 'BGR', 'ROU', 'UKR', 'RUS', 'GEO'] },
  { id: 'red-sea', category: 'borders', text: 'Name a country with a Red Sea coastline',
    countries: ['EGY', 'SDN', 'ERI', 'DJI', 'SAU', 'YEM', 'ISR', 'JOR'] },
  { id: 'arabian', category: 'countries', text: 'Name a country on the Arabian Peninsula',
    countries: ['SAU', 'YEM', 'OMN', 'ARE', 'QAT', 'BHR', 'KWT'] },
  { id: 'nordic', category: 'countries', text: 'Name a Nordic country',
    countries: ['NOR', 'SWE', 'FIN', 'DNK', 'ISL'] },
  { id: 'prime-meridian', category: 'countries', text: 'Name a country the Prime Meridian (0° longitude) passes through',
    countries: ['GBR', 'FRA', 'ESP', 'DZA', 'MLI', 'BFA', 'TGO', 'GHA'] },
  { id: 'capricorn', category: 'countries', text: 'Name a country the Tropic of Capricorn passes through',
    countries: ['AUS', 'BRA', 'ARG', 'CHL', 'PRY', 'ZAF', 'BWA', 'NAM', 'MOZ', 'MDG', 'TON'] },
  { id: 'cancer', category: 'countries', text: 'Name a country the Tropic of Cancer passes through',
    countries: ['MEX', 'BHS', 'USA', 'DZA', 'MLI', 'MRT', 'NER', 'LBY', 'EGY', 'SAU', 'ARE', 'OMN', 'IND', 'BGD', 'MMR', 'CHN', 'TWN', 'ESH'].filter((x) => x !== 'ESH') },
  { id: 'pacific-americas', category: 'borders', text: 'Name a country in the Americas with a Pacific coastline',
    countries: ['CAN', 'USA', 'MEX', 'GTM', 'SLV', 'HND', 'NIC', 'CRI', 'PAN', 'COL', 'ECU', 'PER', 'CHL'] },
  { id: 'two-oceans', category: 'borders', text: 'Name a country with coastline on both the Atlantic and Pacific Oceans',
    countries: ['CAN', 'USA', 'MEX', 'GTM', 'HND', 'NIC', 'CRI', 'PAN', 'COL', 'CHL'] },
  { id: 'monarchies-europe', category: 'countries', text: 'Name a European country with a monarch',
    countries: ['GBR', 'ESP', 'NLD', 'BEL', 'LUX', 'DNK', 'NOR', 'SWE', 'MCO', 'LIE', 'AND', 'VAT'] },
  { id: 'microstates', category: 'countries', text: 'Name a country smaller than 500 km²',
    countries: ['VAT', 'MCO', 'NRU', 'TUV', 'SMR', 'LIE', 'MHL', 'KNA', 'MDV', 'MLT', 'GRD', 'VCT', 'BRB', 'ATG', 'SYC', 'PLW', 'AND'] },
  { id: 'euro', category: 'languages', text: 'Name a country that uses the euro (€)',
    countries: ['DEU', 'FRA', 'ITA', 'ESP', 'PRT', 'NLD', 'BEL', 'LUX', 'AUT', 'IRL', 'FIN', 'GRC', 'SVN', 'SVK', 'EST', 'LVA', 'LTU', 'CYP', 'MLT', 'HRV', 'MCO', 'SMR', 'VAT', 'AND', 'MNE', 'UNK'] },
];

function build(): KPrompt[] {
  const prompts: KPrompt[] = [];

  for (const h of HAND) {
    prompts.push({ id: h.id, category: h.category, text: h.text, answers: ids(h.countries).map(countryAnswer) });
  }

  // Borders
  for (const c of COUNTRIES) {
    if (c.borders.length >= 4) {
      prompts.push({
        id: `border-${c.id}`, category: 'borders', text: `Name a country that borders ${c.name}`,
        answers: ids(c.borders).map(countryAnswer),
      });
    }
  }

  // Subregions
  const subs = new Map<string, Country[]>();
  for (const c of COUNTRIES) subs.set(c.subregion, [...(subs.get(c.subregion) ?? []), c]);
  for (const [sub, list] of subs) {
    if (list.length >= 5) {
      prompts.push({ id: `sub-${sub}`, category: 'countries', text: `Name a country in ${sub}`, answers: list.map(countryAnswer) });
    }
  }

  // Landlocked per continent + capitals per continent
  for (const cont of CONTINENTS) {
    const ll = COUNTRIES.filter((c) => c.continent === cont && c.landlocked);
    if (ll.length >= 4) {
      prompts.push({ id: `landlocked-${cont}`, category: 'countries', text: `Name a landlocked country in ${cont}`, answers: ll.map(countryAnswer) });
    }
    const caps = COUNTRIES.filter((c) => c.continent === cont).flatMap(capitalAnswer);
    prompts.push({ id: `capitals-${cont}`, category: 'capitals', text: `Name a capital city in ${cont}`, answers: caps });
  }
  for (const sub of ['South-Eastern Asia', 'Western Africa', 'Caribbean', 'Eastern Europe', 'Western Asia', 'Central America']) {
    const caps = (subs.get(sub) ?? []).flatMap(capitalAnswer);
    if (caps.length >= 5) prompts.push({ id: `capsub-${sub}`, category: 'capitals', text: `Name a capital city in ${sub}`, answers: caps });
  }

  // Languages
  for (const lang of ['English', 'French', 'Spanish', 'Arabic', 'Portuguese', 'German', 'Russian', 'Dutch', 'Italian', 'Swahili']) {
    const list = COUNTRIES.filter((c) => c.languages.includes(lang));
    if (list.length >= 4) {
      prompts.push({ id: `lang-${lang}`, category: 'languages', text: `Name a country where ${lang} is an official language`, answers: list.map(countryAnswer) });
    }
  }

  // Rivers
  for (const r of RIVERS) {
    if (r.countries.length >= 3) {
      prompts.push({
        id: `river-${r.id}`, category: 'rivers', text: `Name a country the ${r.name} River flows through`,
        answers: ids(r.countries).map((c) => ({ ...countryAnswer(c), fact: `${r.name}: ${r.funFacts[0]}` })),
      });
    }
  }
  prompts.push({
    id: 'rivers-europe', category: 'rivers', text: 'Name a major river in Europe',
    answers: RIVERS.filter((r) => r.continent === 'Europe').map((r) => ({ name: r.name, aliases: r.aliases ?? [], fame: Math.min(95, Math.round(r.lengthKm / 30)), fact: r.funFacts[0] })),
  });
  prompts.push({
    id: 'rivers-asia', category: 'rivers', text: 'Name a major river in Asia',
    answers: RIVERS.filter((r) => r.continent === 'Asia').map((r) => ({ name: r.name, aliases: r.aliases ?? [], fame: Math.min(95, Math.round(r.lengthKm / 60)), fact: r.funFacts[0] })),
  });
  prompts.push({
    id: 'rivers-africa', category: 'rivers', text: 'Name a major river in Africa',
    answers: RIVERS.filter((r) => r.continent === 'Africa').map((r) => ({ name: r.name, aliases: r.aliases ?? [], fame: r.id === 'nile' ? 98 : Math.min(80, Math.round(r.lengthKm / 60)), fact: r.funFacts[0] })),
  });
  prompts.push({
    id: 'rivers-namerica', category: 'rivers', text: 'Name a major river in North America',
    answers: RIVERS.filter((r) => r.continent === 'North America').map((r) => ({ name: r.name, aliases: r.aliases ?? [], fame: r.id === 'mississippi' ? 95 : Math.min(80, Math.round(r.lengthKm / 45)), fact: r.funFacts[0] })),
  });

  // Letters
  for (const letter of 'ABCGIKLMNPST') {
    const list = COUNTRIES.filter((c) => c.name.startsWith(letter));
    if (list.length >= 5) {
      prompts.push({ id: `letter-${letter}`, category: 'countries', text: `Name a country starting with "${letter}"`, answers: list.map(countryAnswer) });
    }
  }

  return prompts.filter((p) => p.answers.length >= 3);
}

export const K_PROMPTS: KPrompt[] = build();
export const K_PROMPT_BY_ID = new Map(K_PROMPTS.map((p) => [p.id, p]));

/** Every place name we know about: used for autocomplete so suggestions don't give answers away. */
export const ALL_PLACE_NAMES: string[] = Array.from(
  new Set([
    ...COUNTRIES.map((c) => c.name),
    ...COUNTRIES.flatMap((c) => c.capitals),
    ...RIVERS.map((r) => r.name),
  ]),
).sort();
