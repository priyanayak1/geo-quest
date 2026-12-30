import { COUNTRIES, COUNTRY_BY_ID, CONTINENTS, fameOf, capitalAliases } from './countries.js';
import { RIVERS } from './rivers.js';
import KRILLION_FAME from './krillionFame.json';

export const K_CATEGORY_META = {
  countries: { emoji: '🌍', color: '#6366f1' },
  capitals: { emoji: '🏛️', color: '#f59e0b' },
  borders: { emoji: '🧭', color: '#ef4444' },
  rivers: { emoji: '🌊', color: '#0ea5e9' },
  languages: { emoji: '🗣️', color: '#a855f7' },
  islands: { emoji: '🏝️', color: '#10b981' },
};

const fmt = new Intl.NumberFormat('en-US');

function countryFame(c) {
  return KRILLION_FAME[c.id] ?? fameOf(c);
}

function countryFact(c) {
  const bits = [`${c.name} is in ${c.subregion}`, `its capital is ${c.capitals[0]}`, `it covers ${fmt.format(Math.round(c.area))} km²`];
  if (c.landlocked) bits.push('it is landlocked');
  return bits.join(', ') + '.';
}

function countryAnswer(c, customFact) {
  return { name: c.name, aliases: c.aliases, fame: countryFame(c), fact: typeof customFact === 'function' ? customFact(c) : countryFact(c) };
}

function capitalAnswer(c) {
  return c.capitals.map((cap, i) => ({
    name: cap,
    aliases: capitalAliases(cap),
    fame: Math.max(0, countryFame(c) - 8 - i * 20),
    fact: `${cap} is the capital of ${c.name} (${c.subregion}).`,
  }));
}

function ids(list) {
  return list.map((id) => {
    const c = COUNTRY_BY_ID.get(id);
    if (!c) throw new Error(`Unknown country id ${id}`);
    return c;
  });
}

const HAND = [
  { id: 'islands', category: 'islands', text: 'Name a country that is made up entirely of islands',
    fact: 'Around 42 sovereign nations sit entirely on islands with no mainland territory.',
    countries: ['JPN', 'GBR', 'IDN', 'PHL', 'NZL', 'ISL', 'MDG', 'LKA', 'CUB', 'JAM', 'IRL', 'CYP', 'MLT', 'BHS', 'BRB', 'FJI', 'MDV', 'MUS', 'SYC', 'CPV', 'STP', 'COM', 'TON', 'WSM', 'KIR', 'TUV', 'NRU', 'MHL', 'FSM', 'PLW', 'VUT', 'SLB', 'TTO', 'ATG', 'DMA', 'GRD', 'KNA', 'LCA', 'VCT', 'SGP', 'BHR', 'TWN'] },
  { id: 'carib-islands', category: 'islands', text: 'Name an island country in the Caribbean',
    fact: 'The Caribbean Sea holds 11 sovereign island nations, from Cuba to tiny Saint Kitts and Nevis.',
    countries: ['CUB', 'JAM', 'BHS', 'BRB', 'TTO', 'ATG', 'DMA', 'GRD', 'KNA', 'LCA', 'VCT'] },
  { id: 'pacific-islands', category: 'islands', text: 'Name an island country in the Pacific Ocean',
    fact: 'Pacific island nations span Micronesia, Melanesia, and Polynesia across the largest ocean on Earth.',
    countries: ['FJI', 'TON', 'WSM', 'KIR', 'TUV', 'NRU', 'MHL', 'FSM', 'PLW', 'VUT', 'SLB', 'NZL', 'PNG', 'JPN', 'PHL'] },
  { id: 'africa-islands', category: 'islands', text: 'Name an African island country',
    fact: 'Six sovereign African nations are island states in the Atlantic and Indian Oceans.',
    countries: ['MDG', 'MUS', 'SYC', 'CPV', 'STP', 'COM'] },
  { id: 'shared-island', category: 'islands', text: 'Name a country that shares an island with another country',
    fact: 'Hispaniola, Ireland, Borneo, Timor, and New Guinea are all divided between sovereign states.',
    countries: ['HTI', 'DOM', 'IRL', 'GBR', 'IDN', 'MYS', 'BRN', 'TLS', 'PNG'] },
  { id: 'equator', category: 'countries', text: 'Name a country the Equator passes through',
    fact: 'The Equator crosses 13 countries across South America, Africa, and Asia-Pacific.',
    countries: ['ECU', 'COL', 'BRA', 'STP', 'GAB', 'COG', 'COD', 'UGA', 'KEN', 'SOM', 'MDV', 'IDN', 'KIR'] },
  { id: 'andes', category: 'countries', text: 'Name a country the Andes mountains run through',
    fact: 'Stretching ~7,000 km along South America’s western edge, the Andes cross seven countries.',
    countries: ['ARG', 'CHL', 'PER', 'BOL', 'ECU', 'COL', 'VEN'] },
  { id: 'himalayas', category: 'countries', text: 'Name a country with part of the Himalayas',
    fact: 'The Himalayas span five nations and contain all 14 of the world’s 8,000-meter peaks.',
    countries: ['NPL', 'IND', 'CHN', 'BTN', 'PAK'] },
  { id: 'alps', category: 'countries', text: 'Name a country with part of the Alps',
    fact: 'The Alpine arc stretches across seven sovereign countries from France to Slovenia.',
    countries: ['CHE', 'AUT', 'ITA', 'FRA', 'DEU', 'SVN', 'LIE'] },
  { id: 'sahara', category: 'countries', text: 'Name a country with part of the Sahara Desert',
    fact: 'Covering ~9.2 million km², the Sahara spans ten sovereign nations across North Africa.',
    countries: ['EGY', 'LBY', 'DZA', 'MAR', 'TUN', 'MRT', 'MLI', 'NER', 'TCD', 'SDN'] },
  { id: 'caspian', category: 'borders', text: 'Name a country with a Caspian Sea coastline',
    fact: 'The Caspian Sea—the world’s largest inland body of water—is bordered by five countries.',
    countries: ['RUS', 'KAZ', 'TKM', 'IRN', 'AZE'] },
  { id: 'med', category: 'borders', text: 'Name a country with a Mediterranean Sea coastline',
    fact: 'Over 20 countries across Europe, Africa, and Western Asia touch the Mediterranean.',
    countries: ['ESP', 'FRA', 'MCO', 'ITA', 'MLT', 'SVN', 'HRV', 'BIH', 'MNE', 'ALB', 'GRC', 'TUR', 'CYP', 'SYR', 'LBN', 'ISR', 'PSE', 'EGY', 'LBY', 'TUN', 'DZA', 'MAR'] },
  { id: 'baltic', category: 'borders', text: 'Name a country with a Baltic Sea coastline',
    fact: 'Nine countries border the brackish Baltic Sea in Northern Europe.',
    countries: ['SWE', 'FIN', 'RUS', 'EST', 'LVA', 'LTU', 'POL', 'DEU', 'DNK'] },
  { id: 'black-sea', category: 'borders', text: 'Name a country with a Black Sea coastline',
    fact: 'Six nations border the Black Sea, connected to the Mediterranean via the Turkish Straits.',
    countries: ['TUR', 'BGR', 'ROU', 'UKR', 'RUS', 'GEO'] },
  { id: 'red-sea', category: 'borders', text: 'Name a country with a Red Sea coastline',
    fact: 'Eight countries touch the Red Sea and its northern Gulf of Aqaba.',
    countries: ['EGY', 'SDN', 'ERI', 'DJI', 'SAU', 'YEM', 'ISR', 'JOR'] },
  { id: 'persian-gulf', category: 'borders', text: 'Name a country with a Persian Gulf coastline',
    fact: 'Eight nations border the Persian Gulf, linked to the Arabian Sea via the Strait of Hormuz.',
    countries: ['IRN', 'IRQ', 'KWT', 'SAU', 'BHR', 'QAT', 'ARE', 'OMN'] },
  { id: 'arabian', category: 'countries', text: 'Name a country on the Arabian Peninsula',
    fact: 'Seven countries lie on the Arabian Peninsula, the largest peninsula on Earth.',
    countries: ['SAU', 'YEM', 'OMN', 'ARE', 'QAT', 'BHR', 'KWT'] },
  { id: 'nordic', category: 'countries', text: 'Name a Nordic country',
    fact: 'The five Nordic countries share deep historical ties and cross-design flags.',
    countries: ['NOR', 'SWE', 'FIN', 'DNK', 'ISL'] },
  { id: 'baltic-states', category: 'countries', text: 'Name one of the three Baltic states',
    fact: 'Estonia, Latvia, and Lithuania sit on the eastern shore of the Baltic Sea.',
    countries: ['EST', 'LVA', 'LTU'] },
  { id: 'benelux', category: 'countries', text: 'Name one of the Benelux countries',
    fact: 'Belgium, the Netherlands, and Luxembourg formed the Benelux union in 1944.',
    countries: ['BEL', 'NLD', 'LUX'] },
  { id: 'caucasus', category: 'countries', text: 'Name a country in the South Caucasus',
    fact: 'Georgia, Armenia, and Azerbaijan sit between the Black Sea and the Caspian Sea.',
    countries: ['GEO', 'ARM', 'AZE'] },
  { id: 'horn-of-africa', category: 'countries', text: 'Name a country in the Horn of Africa',
    fact: 'The Horn of Africa juts into the Arabian Sea across Ethiopia, Eritrea, Djibouti, and Somalia.',
    countries: ['ETH', 'ERI', 'DJI', 'SOM'] },
  { id: 'balkan', category: 'countries', text: 'Name a country on the Balkan Peninsula',
    fact: 'Named after the Balkan Mountains, the peninsula spans southeastern Europe.',
    countries: ['ALB', 'BIH', 'BGR', 'HRV', 'GRC', 'UNK', 'MNE', 'MKD', 'ROU', 'SRB', 'SVN', 'TUR'] },
  { id: 'prime-meridian', category: 'countries', text: 'Name a country the Prime Meridian (0° longitude) passes through',
    fact: 'Eight countries lie along 0° longitude from the UK down to Ghana.',
    countries: ['GBR', 'FRA', 'ESP', 'DZA', 'MLI', 'BFA', 'TGO', 'GHA'] },
  { id: 'capricorn', category: 'countries', text: 'Name a country the Tropic of Capricorn passes through',
    fact: 'At ~23.4°S, the Tropic of Capricorn crosses South America, southern Africa, Australia, and Tonga.',
    countries: ['AUS', 'BRA', 'ARG', 'CHL', 'PRY', 'ZAF', 'BWA', 'NAM', 'MOZ', 'MDG', 'TON'] },
  { id: 'cancer', category: 'countries', text: 'Name a country the Tropic of Cancer passes through',
    fact: 'At ~23.4°N, the Tropic of Cancer crosses North America, the Sahara, Arabia, India, and East Asia.',
    countries: ['MEX', 'BHS', 'USA', 'DZA', 'MLI', 'MRT', 'NER', 'LBY', 'EGY', 'SAU', 'ARE', 'OMN', 'IND', 'BGD', 'MMR', 'CHN', 'TWN'] },
  { id: 'arctic-circle', category: 'countries', text: 'Name a country crossed by the Arctic Circle',
    fact: 'Eight countries have territory north of 66.5°N, including Iceland (Grímsey island).',
    countries: ['NOR', 'SWE', 'FIN', 'RUS', 'USA', 'CAN', 'DNK', 'ISL'] },
  { id: 'pacific-americas', category: 'borders', text: 'Name a country in the Americas with a Pacific coastline',
    fact: 'Thirteen nations in North, Central, and South America face the Pacific Ocean.',
    countries: ['CAN', 'USA', 'MEX', 'GTM', 'SLV', 'HND', 'NIC', 'CRI', 'PAN', 'COL', 'ECU', 'PER', 'CHL'] },
  { id: 'two-oceans', category: 'borders', text: 'Name a country with coastline on both the Atlantic and Pacific Oceans',
    fact: 'Ten American countries touch both the Atlantic/Caribbean and the Pacific.',
    countries: ['CAN', 'USA', 'MEX', 'GTM', 'HND', 'NIC', 'CRI', 'PAN', 'COL', 'CHL'] },
  { id: 'monarchies-europe', category: 'countries', text: 'Name a European country with a monarch',
    fact: 'Twelve European sovereign states are monarchies, from the UK to Vatican City.',
    countries: ['GBR', 'ESP', 'NLD', 'BEL', 'LUX', 'DNK', 'NOR', 'SWE', 'MCO', 'LIE', 'AND', 'VAT'] },
  { id: 'monarchies-world', category: 'countries', text: 'Name a non-European country with a monarch',
    fact: 'Outside Europe, countries from Japan and Thailand to Morocco and Tonga have monarchs.',
    countries: ['JPN', 'THA', 'KHM', 'MYS', 'BRN', 'SAU', 'JOR', 'OMN', 'QAT', 'BHR', 'KWT', 'MAR', 'LSO', 'SWZ', 'TON'] },
  { id: 'transcontinental', category: 'countries', text: 'Name a transcontinental country spanning two continents',
    fact: 'Russia, Turkey, Egypt, Kazakhstan, Azerbaijan, Georgia, Indonesia, and Panama straddle continental boundaries.',
    countries: ['RUS', 'TUR', 'EGY', 'KAZ', 'AZE', 'GEO', 'IDN', 'PAN'] },
  { id: 'microstates', category: 'countries', text: 'Name a country smaller than 500 km²',
    fact: 'Vatican City (0.49 km²) and Monaco (2.02 km²) are the smallest sovereign states on Earth.',
    countries: ['VAT', 'MCO', 'NRU', 'TUV', 'SMR', 'LIE', 'MHL', 'KNA', 'MDV', 'MLT', 'GRD', 'VCT', 'BRB', 'ATG', 'SYC', 'PLW', 'AND'] },
  { id: 'euro', category: 'languages', text: 'Name a country that uses the euro (€)',
    fact: 'Twenty EU members plus Andorra, Monaco, San Marino, Vatican City, Montenegro, and Kosovo use the euro.',
    countries: ['DEU', 'FRA', 'ITA', 'ESP', 'PRT', 'NLD', 'BEL', 'LUX', 'AUT', 'IRL', 'FIN', 'GRC', 'SVN', 'SVK', 'EST', 'LVA', 'LTU', 'CYP', 'MLT', 'HRV', 'MCO', 'SMR', 'VAT', 'AND', 'MNE', 'UNK'] },
  { id: 'enclave-or-double-ll', category: 'countries', text: 'Name a country that is an enclave or doubly landlocked',
    fact: 'Lesotho, San Marino, and Vatican City are enclaves; Liechtenstein and Uzbekistan are doubly landlocked.',
    countries: ['LSO', 'SMR', 'VAT', 'LIE', 'UZB'] },
];

function build() {
  const prompts = [];

  for (const h of HAND) {
    prompts.push({
      id: h.id,
      category: h.category,
      text: h.text,
      fact: h.fact,
      answers: ids(h.countries).map(countryAnswer),
    });
  }

  // Borders
  for (const c of COUNTRIES) {
    if (c.borders.length >= 4) {
      prompts.push({
        id: `border-${c.id}`, category: 'borders', text: `Name a country that borders ${c.name}`,
        fact: `${c.name} shares land borders with ${c.borders.length} neighbors.`,
        answers: ids(c.borders).map(countryAnswer),
      });
    }
  }

  // Border count extremes (data-derived)
  const oneBorder = COUNTRIES.filter((c) => c.borders.length === 1);
  prompts.push({
    id: 'one-border', category: 'borders', text: 'Name a country that borders exactly ONE other country',
    fact: 'Countries like Portugal, Canada, Ireland, South Korea, and Qatar share a land border with just one neighbor.',
    answers: oneBorder.map((c) => countryAnswer(c, (x) => `${x.name} borders only ${COUNTRY_BY_ID.get(x.borders[0])?.name ?? x.borders[0]}.`)),
  });

  const manyBorders = COUNTRIES.filter((c) => c.borders.length >= 8);
  prompts.push({
    id: 'many-borders', category: 'borders', text: 'Name a country that borders at least 8 other countries',
    fact: 'China and Russia top the world with 14 land neighbors each, followed by Brazil (10) and Germany (9).',
    answers: manyBorders.map((c) => countryAnswer(c, (x) => `${x.name} shares land borders with ${x.borders.length} countries.`)),
  });

  const noLandBorders = COUNTRIES.filter((c) => c.borders.length === 0);
  prompts.push({
    id: 'no-land-borders', category: 'islands', text: 'Name a country with NO land borders',
    fact: 'Island nations and Australia have zero land borders.',
    answers: noLandBorders.map(countryAnswer),
  });

  // Area bands (data-derived)
  const giantCountries = COUNTRIES.filter((c) => c.area >= 1_000_000);
  prompts.push({
    id: 'area-million', category: 'countries', text: 'Name a country larger than 1,000,000 km²',
    fact: `${giantCountries.length} countries cover at least 1 million km², from Russia down to Mauritania.`,
    answers: giantCountries.map(countryAnswer),
  });

  const smallCountries = COUNTRIES.filter((c) => c.area > 0 && c.area < 5000);
  prompts.push({
    id: 'area-under-5k', category: 'countries', text: 'Name a country smaller than 5,000 km²',
    fact: `${smallCountries.length} countries cover less than 5,000 km² (smaller than Delaware).`,
    answers: smallCountries.map(countryAnswer),
  });

  // Multiple capitals & -stan countries
  const multiCap = COUNTRIES.filter((c) => c.capitals.length > 1);
  prompts.push({
    id: 'multi-capital', category: 'capitals', text: 'Name a country with more than one official capital',
    fact: 'South Africa (3), Bolivia (2), Sri Lanka (2), Eswatini (2), and Palestine (2) split capital duties.',
    answers: multiCap.map((c) => countryAnswer(c, (x) => `${x.name}'s capitals are ${x.capitals.join(' and ')}.`)),
  });

  const stan = COUNTRIES.filter((c) => c.name.endsWith('stan'));
  prompts.push({
    id: 'stan-countries', category: 'countries', text: 'Name a country whose English name ends in “-stan”',
    fact: 'Seven countries end in "-stan" (meaning "land of" in Persian).',
    answers: stan.map(countryAnswer),
  });

  // Subregions
  const subs = new Map();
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
  for (const sub of [
    'South-Eastern Asia', 'Western Africa', 'Caribbean', 'Eastern Europe', 'Western Asia',
    'Central America', 'South America', 'Southern Asia', 'Northern Europe', 'Southern Europe',
    'Western Europe', 'Eastern Africa', 'Northern Africa', 'Southern Africa',
  ]) {
    const caps = (subs.get(sub) ?? []).flatMap(capitalAnswer);
    if (caps.length >= 5) prompts.push({ id: `capsub-${sub}`, category: 'capitals', text: `Name a capital city in ${sub}`, answers: caps });
  }

  // Capitals starting with common letters
  for (const letter of 'ABCKLMPRST') {
    const caps = COUNTRIES.filter((c) => c.capitals[0]?.startsWith(letter)).flatMap(capitalAnswer);
    if (caps.length >= 5) {
      prompts.push({ id: `capletter-${letter}`, category: 'capitals', text: `Name a capital city starting with “${letter}”`, answers: caps });
    }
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
        fact: r.funFacts[0],
        answers: ids(r.countries).map((c) => ({ ...countryAnswer(c), fact: `${r.name}: ${r.funFacts[0]}` })),
      });
    }
  }
  for (const cont of ['Europe', 'Asia', 'Africa', 'North America', 'South America']) {
    const list = RIVERS.filter((r) => r.continent === cont);
    if (list.length >= 3) {
      prompts.push({
        id: `rivers-${cont.toLowerCase().replace(/\s+/g, '-')}`,
        category: 'rivers',
        text: `Name a major river in ${cont}`,
        answers: list.map((r) => ({ name: r.name, aliases: r.aliases ?? [], fame: Math.min(95, Math.round(r.lengthKm / 45)), fact: r.funFacts[0] })),
      });
    }
  }

  // Letters
  for (const letter of 'ABCGIKLMNPST') {
    const list = COUNTRIES.filter((c) => c.name.startsWith(letter));
    if (list.length >= 5) {
      prompts.push({ id: `letter-${letter}`, category: 'countries', text: `Name a country starting with “${letter}”`, answers: list.map(countryAnswer) });
    }
  }

  return prompts.filter((p) => p.answers.length >= 3);
}

export const K_PROMPTS = build();
export const K_PROMPT_BY_ID = new Map(K_PROMPTS.map((p) => [p.id, p]));

/** Every place name we know about: used for autocomplete so suggestions don't give answers away. */
export const ALL_PLACE_NAMES = Array.from(
  new Set([
    ...COUNTRIES.map((c) => c.name),
    ...COUNTRIES.flatMap((c) => c.capitals),
    ...RIVERS.map((r) => r.name),
  ]),
).sort();
