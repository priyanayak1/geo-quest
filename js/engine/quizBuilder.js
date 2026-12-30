import { COUNTRIES, COUNTRY_BY_ID, acceptedCapitals, acceptedNames, countriesIn } from '../data/countries.js';
import { countriesForScope } from '../data/packs.js';
import { REGIONS, SUBDIVISIONS } from '../data/subdivisions.js';
import { RIVERS } from '../data/rivers.js';
import { CITY_BY_ID, CITY_SCOPES, LANDMARK_BY_ID, PHYSICAL_PACKS, WORLD_CITIES, WORLD_LANDMARKS, findPhysical } from '../data/worldFeatures.js';
import { shuffle } from './srs.js';
import { normalize } from './fuzzy.js';
import { langForCountry, langForSubdivision } from '../lib/speech.js';
import { namingLabel, namingQuestionFromKey } from './naming.js';
import { neighborsQuestionFromKey, silhouetteNeighborsLabel, silhouetteQuestionFromKey } from './silhouetteNeighbors.js';
import CITIES from '../data/cities.json';

/**
 * @typedef {'mcq'|'type'|'click'} AnswerMode
 * @typedef {'world'|'us'|'mx'|'ca'|'in'} MapKey
 * @typedef {Object} Question
 * @property {string} key            spaced-repetition card key
 * @property {string} text
 * @property {string} answer         display answer
 * @property {string[]} accepted
 * @property {string[]} competitors
 * @property {string[]} [choices]
 * @property {string[]} [choiceFlags] iso2 codes, when choices are flags (parallel to choices)
 * @property {string[]} [choiceLangs] BCP-47 locales for each choice (parallel to choices)
 * @property {AnswerMode} mode
 * @property {{kind:'globe',countryId:string}|{kind:'flag',iso2:string}|{kind:'map',map:MapKey,highlight?:string,target?:string,continent?:string}|{kind:'river',riverId:string}} [visual]
 * @property {string} [fact]
 * @property {Question} [followUp]
 * @property {string} [successText]
 * @property {string} [speakPrompt]   place name mentioned in the prompt, for the pronunciation button
 * @property {string} [speakPromptLang]
 * @property {string} [speakAnswerLang]
 */

const CITY_DATA = CITIES;
const COUNTRY_BY_NAME = new Map(COUNTRIES.map((c) => [c.name, c]));
const COUNTRY_BY_CAPITAL = new Map(COUNTRIES.map((c) => [c.capitals[0], c]));

const countryLangByName = (name) => {
  const c = COUNTRY_BY_NAME.get(name);
  return c ? langForCountry(c, 'country') : 'en-US';
};

/**
 * Wrong options for a capital question: real non-capital cities from the same country/state,
 * so you can't rule options out just because they're capitals of somewhere else.
 * Falls back to the given pools when a place has fewer than 3 notable cities (e.g. Vatican City).
 */
function cityChoices(correct, accepted, cities, ...fallbacks) {
  const bad = new Set(accepted.map(normalize));
  const out = [];
  const seen = new Set();
  for (const pool of [shuffle(cities), ...fallbacks.map((f) => shuffle(f))]) {
    for (const x of pool) {
      const k = normalize(x);
      if (out.length >= 3) break;
      if (bad.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(x);
    }
  }
  return shuffle([correct, ...out]);
}

/** Wrong options from nearby countries' real capitals (borders & subregion first, then continent, then world). */
function nearbyCapitalChoices(c) {
  const bad = new Set(acceptedCapitals(c).map(normalize));
  const borderSet = new Set(c.borders ?? []);
  const borders = COUNTRIES.filter((x) => borderSet.has(x.id)).map((x) => x.capitals[0]);
  const sameSub = COUNTRIES.filter((x) => x.id !== c.id && x.subregion === c.subregion).map((x) => x.capitals[0]);
  const sameCont = COUNTRIES.filter((x) => x.id !== c.id && x.continent === c.continent).map((x) => x.capitals[0]);
  const all = COUNTRIES.filter((x) => x.id !== c.id).map((x) => x.capitals[0]);
  const out = [];
  const seen = new Set();
  for (const pool of [shuffle(borders), shuffle(sameSub), shuffle(sameCont), shuffle(all)]) {
    for (const cap of pool) {
      const k = normalize(cap);
      if (out.length >= 3) break;
      if (!cap || bad.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(cap);
    }
  }
  return shuffle([c.capitals[0], ...out]);
}

const ALL_CAPITALS = COUNTRIES.flatMap(acceptedCapitals);
const ALL_COUNTRY_NAMES = COUNTRIES.flatMap(acceptedNames);

/** Pick n distractors, preferring items from the "near" list (same continent etc.). */
function distractors(correct, near, far, n = 3) {
  const out = [];
  for (const pool of [shuffle(near), shuffle(far)]) {
    for (const x of pool) {
      if (out.length >= n) break;
      if (x !== correct && !out.includes(x)) out.push(x);
    }
  }
  return out;
}

function mcq(correct, near, far) {
  return shuffle([correct, ...distractors(correct, near, far)]);
}

// ---------- Capitals ----------

export function capitalQuestion(c, dir, mode, choicesMode = 'cities') {
  const sameCont = countriesIn(c.continent);
  const cityLang = langForCountry(c, 'city');
  const nameLang = langForCountry(c, 'country');
  if (dir === 'country-to-capital') {
    const choices = mode === 'mcq'
      ? (choicesMode === 'capitals'
          ? nearbyCapitalChoices(c)
          : cityChoices(c.capitals[0], acceptedCapitals(c), CITY_DATA.countries[c.id] ?? [], sameCont.map((x) => x.capitals[0]), COUNTRIES.map((x) => x.capitals[0])))
      : undefined;
    const choiceLangs = choices?.map((cap) => {
      if (choicesMode === 'capitals') {
        const owner = COUNTRY_BY_CAPITAL.get(cap);
        return owner ? langForCountry(owner, 'city') : 'en-US';
      }
      return cityLang;
    });
    return {
      key: `capital:${c.id}`,
      text: `What is the capital of ${c.name}?`,
      speakPrompt: c.name,
      speakPromptLang: nameLang,
      speakAnswerLang: cityLang,
      answer: c.capitals[0],
      accepted: acceptedCapitals(c),
      competitors: ALL_CAPITALS,
      choices,
      choiceLangs,
      mode,
      visual: { kind: 'globe', countryId: c.id },
      fact: c.capitals.length > 1 ? `${c.name} has more than one capital: ${c.capitals.join(', ')}.` : undefined,
    };
  }
  const sameSubNames = COUNTRIES.filter((x) => x.id !== c.id && x.subregion === c.subregion).map((x) => x.name);
  const choices = mode === 'mcq' ? mcq(c.name, sameSubNames.length >= 3 ? sameSubNames : sameCont.map((x) => x.name), COUNTRIES.map((x) => x.name)) : undefined;
  return {
    key: `capitalrev:${c.id}`,
    text: `${c.capitals[0]} is the capital of which country?`,
    speakPrompt: c.capitals[0],
    speakPromptLang: cityLang,
    speakAnswerLang: nameLang,
    answer: c.name,
    accepted: acceptedNames(c),
    competitors: ALL_COUNTRY_NAMES,
    choices,
    choiceLangs: choices?.map(countryLangByName),
    mode,
    visual: { kind: 'globe', countryId: c.id },
  };
}

// ---------- Flags ----------

export function flagQuestion(c, dir, mode) {
  const sameCont = countriesIn(c.continent);
  const nameLang = langForCountry(c, 'country');
  if (dir === 'flag-to-country') {
    const choices = mode === 'mcq' ? mcq(c.name, sameCont.map((x) => x.name), COUNTRIES.map((x) => x.name)) : undefined;
    return {
      key: `flag:${c.id}`,
      text: 'Which country does this flag belong to?',
      speakAnswerLang: nameLang,
      answer: c.name,
      accepted: acceptedNames(c),
      competitors: ALL_COUNTRY_NAMES,
      choices,
      choiceLangs: choices?.map(countryLangByName),
      mode,
      visual: { kind: 'flag', iso2: c.iso2 },
    };
  }
  const names = mcq(c.name, sameCont.map((x) => x.name), COUNTRIES.map((x) => x.name));
  const byName = new Map(COUNTRIES.map((x) => [x.name, x.iso2]));
  return {
    key: `flagrev:${c.id}`,
    text: `Pick the flag of ${c.name}`,
    speakPrompt: c.name,
    speakPromptLang: nameLang,
    speakAnswerLang: nameLang,
    answer: c.name,
    accepted: [c.name],
    competitors: [],
    choices: names,
    choiceFlags: names.map((n) => byName.get(n)),
    mode: 'mcq',
  };
}

// ---------- Maps ----------

export function mapItems(map, scope, majorOnly = false) {
  if (map === 'world') {
    return countriesForScope(scope ?? 'World').map((c) => ({ id: c.id, name: c.name, accepted: acceptedNames(c) }));
  }
  const list = majorOnly ? SUBDIVISIONS[map].filter((u) => u.major) : SUBDIVISIONS[map];
  return list.map((s) => ({ id: s.id, name: s.name, accepted: [s.name, ...(s.aliases ?? [])], capital: s }));
}

export function stateCapitalQuestion(region, s, mode) {
  const all = SUBDIVISIONS[region];
  const capNames = Array.from(new Set(all.map((x) => x.capital)));
  const lang = langForSubdivision(region, s.id);
  const choices = mode === 'mcq'
    ? cityChoices(s.capital, [s.capital, ...(s.capitalAliases ?? [])], CITY_DATA.states[s.id] ?? [], CITY_DATA.countries[REGIONS[region]?.country] ?? [], capNames)
    : undefined;
  return {
    key: `statecap:${region}:${s.id}`,
    text: `Great! Now, what's the capital of ${s.name}?`,
    speakPrompt: s.name,
    speakPromptLang: lang,
    speakAnswerLang: lang,
    answer: s.capital,
    accepted: [s.capital, ...(s.capitalAliases ?? [])],
    competitors: all.flatMap((x) => [x.capital, ...(x.capitalAliases ?? [])]),
    choices,
    choiceLangs: choices?.map(() => lang),
    mode,
    visual: { kind: 'map', map: region, highlight: s.id },
  };
}

export function mapQuestion(map, item, pool, mode, capitalFollowUp, continent) {
  const unit = map === 'world' ? 'country' : REGIONS[map].unitLabel;
  const followUp = map !== 'world' && capitalFollowUp && item.capital
    ? stateCapitalQuestion(map, item.capital, mode === 'type' ? 'type' : 'mcq')
    : undefined;
  const competitors = pool.flatMap((p) => p.accepted);
  const itemLang = map === 'world' ? countryLangByName(item.name) : langForSubdivision(map, item.id);
  if (mode === 'click') {
    return {
      key: `map:${map}:${item.id}`,
      text: `Find ${item.name}`,
      speakPrompt: item.name,
      speakPromptLang: itemLang,
      speakAnswerLang: itemLang,
      answer: item.name,
      accepted: item.accepted,
      competitors,
      mode: 'click',
      visual: { kind: 'map', map, target: item.id, continent },
      followUp,
    };
  }
  const choices = mode === 'mcq' ? mcq(item.name, pool.map((p) => p.name), []) : undefined;
  const subByName = map !== 'world' ? new Map(pool.map((p) => [p.name, p.id])) : null;
  return {
    key: `mapname:${map}:${item.id}`,
    text: `Which ${unit} is highlighted?`,
    speakAnswerLang: itemLang,
    answer: item.name,
    accepted: item.accepted,
    competitors: map === 'world' ? ALL_COUNTRY_NAMES : competitors,
    choices,
    choiceLangs: choices?.map((n) => (map === 'world' ? countryLangByName(n) : langForSubdivision(map, subByName?.get(n)))),
    mode,
    visual: { kind: 'map', map, highlight: item.id, continent },
    followUp,
  };
}

// ---------- Rivers ----------

export function riverItems(types) {
  return RIVERS.flatMap((river) => types.map((type) => ({ river, type })));
}

export function riverQuestion(item, mode) {
  const { river: r, type } = item;
  const fact = shuffle(r.funFacts)[0];
  const sameCont = RIVERS.filter((x) => x.continent === r.continent);
  if (type === 'name') {
    return {
      key: `river:${r.id}`,
      text: 'Which river is highlighted?',
      answer: r.name,
      accepted: [r.name, ...(r.aliases ?? [])],
      competitors: RIVERS.flatMap((x) => [x.name, ...(x.aliases ?? [])]),
      choices: mode === 'mcq' ? mcq(r.name, sameCont.map((x) => x.name), RIVERS.map((x) => x.name)) : undefined,
      mode,
      visual: { kind: 'river', riverId: r.id },
      fact,
    };
  }
  if (type === 'mouth') {
    const mouths = Array.from(new Set(RIVERS.map((x) => x.mouth)));
    return {
      key: `rivermouth:${r.id}`,
      text: `Where does the ${r.name} end up (its mouth)?`,
      speakPrompt: r.name,
      answer: r.mouth,
      accepted: [r.mouth],
      competitors: [],
      choices: mcq(r.mouth, sameCont.map((x) => x.mouth), mouths),
      mode: 'mcq',
      visual: { kind: 'river', riverId: r.id },
      fact,
    };
  }
  const correct = COUNTRY_BY_ID.get(shuffle(r.countries)[0]);
  const notIn = COUNTRIES.filter((c) => !r.countries.includes(c.id));
  const near = notIn.filter((c) => c.continent === correct.continent).map((c) => c.name);
  const choices = shuffle([correct.name, ...distractors(correct.name, near, notIn.map((c) => c.name))]);
  return {
    key: `rivercountry:${r.id}`,
    text: `Which of these countries does the ${r.name} flow through?`,
    speakPrompt: r.name,
    speakAnswerLang: langForCountry(correct, 'country'),
    answer: correct.name,
    accepted: [correct.name],
    competitors: [],
    choices,
    choiceLangs: choices.map(countryLangByName),
    mode: 'mcq',
    visual: { kind: 'river', riverId: r.id },
    fact: `${fact} (It flows through: ${r.countries.map((id) => COUNTRY_BY_ID.get(id) .name).join(', ')}.)`,
  };
}

// ---------- World Cities ----------

export function cityItems(scopeId = 'All') {
  return scopeId === 'All' ? WORLD_CITIES : WORLD_CITIES.filter((c) => c.region === scopeId);
}

function cityLangFor(city) {
  if (city.cca2 === 'pr') return 'es-PR';
  const c = COUNTRY_BY_ID.get(city.countryId);
  return c ? langForCountry(c, 'city') : 'en-US';
}

export function cityQuestion(city, pool, mode, opts = {}) {
  const lang = cityLangFor(city);
  const accepted = Array.from(new Set([city.name, ...(city.aliases ?? [])]));
  const competitors = WORLD_CITIES.flatMap((x) => [x.name, ...(x.aliases ?? [])]);
  const box = opts.box ?? CITY_SCOPES.find((s) => s.id === opts.scopeId)?.box ?? null;
  if (mode === 'click') {
    return {
      key: `city:${city.id}`,
      text: `Find ${city.name}`,
      promptFlag: opts.showFlag ? city.cca2 : undefined,
      speakPrompt: city.name,
      speakPromptLang: lang,
      speakAnswerLang: lang,
      answer: city.name,
      accepted,
      competitors,
      mode: 'click',
      visual: { kind: 'overlay', overlayKind: 'city', overlays: pool, target: city.id, box },
      fact: city.detail,
    };
  }
  const sameRegion = WORLD_CITIES.filter((x) => x.region === city.region).map((x) => x.name);
  const choices = mode === 'mcq' ? mcq(city.name, sameRegion, WORLD_CITIES.map((x) => x.name)) : undefined;
  return {
    key: `city:${city.id}`,
    text: 'Which major city is highlighted?',
    speakAnswerLang: lang,
    answer: city.name,
    accepted,
    competitors,
    choices,
    choiceLangs: choices?.map((name) => {
      const match = WORLD_CITIES.find((x) => x.name === name);
      return match ? cityLangFor(match) : 'en-US';
    }),
    mode,
    visual: { kind: 'overlay', overlayKind: 'city', overlays: pool, highlight: city.id, box },
    fact: city.detail,
  };
}

// ---------- Landmarks & Wonders ----------

export function landmarkItems(setFilter = 'all') {
  return setFilter === 'wonders' ? WORLD_LANDMARKS.filter((l) => l.wonder) : WORLD_LANDMARKS;
}

const LANDMARK_COUNTRY_LABELS = Array.from(new Set(WORLD_LANDMARKS.map((l) => l.countryLabel)));

function acceptedLandmarkCountries(l) {
  const out = [l.countryLabel];
  if (l.countryLabel.includes('/')) {
    for (const part of l.countryLabel.split('/')) out.push(part.trim());
  }
  const c = COUNTRY_BY_ID.get(l.countryId);
  if (c && l.cca2 !== 'pr') out.push(...acceptedNames(c));
  if (l.cca2 === 'pr') out.push('Puerto Rico', 'United States', 'USA');
  return Array.from(new Set(out));
}

export function landmarkQuestion(landmark, pool, mode, opts = {}) {
  const c = COUNTRY_BY_ID.get(landmark.countryId);
  const countryLang = landmark.cca2 === 'pr' ? 'es-PR' : c ? langForCountry(c, 'country') : 'en-US';
  const clue = opts.showClues === false ? undefined : landmark.clue;
  if (mode === 'click') {
    return {
      key: `landmark:${landmark.id}`,
      text: `Find ${landmark.name}`,
      clue,
      speakPrompt: landmark.name,
      speakAnswerLang: 'en-US',
      answer: landmark.name,
      accepted: [landmark.name],
      competitors: WORLD_LANDMARKS.map((l) => l.name),
      mode: 'click',
      visual: { kind: 'overlay', overlayKind: 'landmark', overlays: pool, target: landmark.id },
      fact: `${landmark.countryLabel} · ${landmark.clue}`,
    };
  }
  const nearLabels = c
    ? Array.from(new Set([
        ...WORLD_LANDMARKS.filter((l) => l.id !== landmark.id && COUNTRY_BY_ID.get(l.countryId)?.continent === c.continent).map((l) => l.countryLabel),
        ...countriesIn(c.continent).map((x) => x.name),
      ]))
    : LANDMARK_COUNTRY_LABELS;
  const farLabels = Array.from(new Set([...LANDMARK_COUNTRY_LABELS, ...COUNTRIES.map((x) => x.name)]));
  const choices = mode === 'mcq' ? mcq(landmark.countryLabel, nearLabels, farLabels) : undefined;
  return {
    key: `landmark:${landmark.id}`,
    text: `Which country is ${landmark.name} in?`,
    clue,
    speakPrompt: landmark.name,
    speakAnswerLang: countryLang,
    answer: landmark.countryLabel,
    accepted: acceptedLandmarkCountries(landmark),
    competitors: [...ALL_COUNTRY_NAMES, ...LANDMARK_COUNTRY_LABELS],
    choices,
    choiceLangs: choices?.map((lbl) => (lbl === 'Puerto Rico' ? 'es-PR' : countryLangByName(lbl))),
    mode,
    fact: `${landmark.name} is in ${landmark.countryLabel} — ${landmark.clue}.`,
  };
}

// ---------- Physical Geography ----------

export function physicalItems(packId) {
  return PHYSICAL_PACKS.find((p) => p.id === packId) ?? PHYSICAL_PACKS[0];
}

const PHYS_PROMPT = {
  water: 'Which body of water is highlighted?',
  mountain: 'Which mountain range is highlighted?',
  desert: 'Which desert is highlighted?',
};

export function physicalQuestion(pack, item, mode) {
  const accepted = Array.from(new Set([item.name, ...(item.aliases ?? [])]));
  const competitors = pack.items.flatMap((x) => [x.name, ...(x.aliases ?? [])]);
  if (mode === 'click') {
    return {
      key: `phys:${pack.kind}:${item.id}`,
      text: `Find ${item.name}`,
      speakPrompt: item.name,
      speakAnswerLang: 'en-US',
      answer: item.name,
      accepted,
      competitors,
      mode: 'click',
      visual: { kind: 'overlay', overlayKind: pack.kind, overlays: pack.items, target: item.id },
      fact: item.detail,
    };
  }
  const choices = mode === 'mcq' ? mcq(item.name, pack.items.map((x) => x.name), []) : undefined;
  return {
    key: `phys:${pack.kind}:${item.id}`,
    text: PHYS_PROMPT[pack.kind] ?? 'Which feature is highlighted?',
    speakAnswerLang: 'en-US',
    answer: item.name,
    accepted,
    competitors,
    choices,
    mode,
    visual: { kind: 'overlay', overlayKind: pack.kind, overlays: pack.items, highlight: item.id },
    fact: item.detail,
  };
}

// ---------- Mixed review (rebuild a question from its card key) ----------
export function questionFromKey(key) {
  const [kind, a, b] = key.split(':');
  const c = COUNTRY_BY_ID.get(a);
  switch (kind) {
    case 'capital': return c ? capitalQuestion(c, 'country-to-capital', 'mcq') : null;
    case 'capitalrev': return c ? capitalQuestion(c, 'capital-to-country', 'mcq') : null;
    case 'flag': return c ? flagQuestion(c, 'flag-to-country', 'mcq') : null;
    case 'flagrev': return c ? flagQuestion(c, 'country-to-flag', 'mcq') : null;
    case 'map':
    case 'mapname': {
      const map = a;
      const items = mapItems(map);
      const it = items.find((x) => x.id === b);
      return it ? mapQuestion(map, it, items, kind === 'map' ? 'click' : 'mcq', false) : null;
    }
    case 'statecap': {
      const s = SUBDIVISIONS[a ]?.find((x) => x.id === b);
      return s ? { ...stateCapitalQuestion(a, s, 'mcq'), text: `What's the capital of ${s.name}?` } : null;
    }
    case 'river':
    case 'rivermouth':
    case 'rivercountry': {
      const r = RIVERS.find((x) => x.id === a);
      const type = kind === 'river' ? 'name' : kind === 'rivermouth' ? 'mouth' : 'country';
      return r ? riverQuestion({ river: r, type }, 'mcq') : null;
    }
    case 'city': {
      const city = CITY_BY_ID.get(a);
      return city ? cityQuestion(city, WORLD_CITIES, 'click', { showFlag: true }) : null;
    }
    case 'landmark': {
      const l = LANDMARK_BY_ID.get(a);
      return l ? landmarkQuestion(l, WORLD_LANDMARKS, 'mcq', { showClues: true }) : null;
    }
    case 'phys': {
      const found = findPhysical(a, b);
      return found ? physicalQuestion(found.pack, found.item, 'click') : null;
    }
    case 'naming': return namingQuestionFromKey(key);
    case 'silhouette': return silhouetteQuestionFromKey(key);
    case 'neighbors': return neighborsQuestionFromKey(key);
  }
  return null;
}

/** Human label for a card key (progress page). */
export function labelForKey(key) {
  const [kind, a, b] = key.split(':');
  const c = COUNTRY_BY_ID.get(a);
  switch (kind) {
    case 'capital': case 'capitalrev': return c ? `Capital of ${c.name}` : key;
    case 'flag': case 'flagrev': return c ? `Flag of ${c.name}` : key;
    case 'map': case 'mapname': {
      if (a === 'world') return `${COUNTRY_BY_ID.get(b)?.name ?? b} on the map`;
      return `${SUBDIVISIONS[a ]?.find((x) => x.id === b)?.name ?? b} on the map`;
    }
    case 'statecap': return `Capital of ${SUBDIVISIONS[a ]?.find((x) => x.id === b)?.name ?? b}`;
    case 'river': case 'rivermouth': case 'rivercountry': return `${RIVERS.find((r) => r.id === a)?.name ?? a} River`;
    case 'city': return `${CITY_BY_ID.get(a)?.name ?? a} (city)`;
    case 'landmark': return LANDMARK_BY_ID.get(a)?.name ?? a;
    case 'phys': return findPhysical(a, b)?.item.name ?? b ?? key;
    case 'naming': return namingLabel(key);
    case 'silhouette': case 'neighbors': return silhouetteNeighborsLabel(key);
    default: return key;
  }
}
