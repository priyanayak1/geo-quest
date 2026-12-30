import { COUNTRIES, COUNTRY_BY_ID, acceptedNames } from '../data/countries.js';
import { countriesForScope } from '../data/packs.js';
import { REGIONS, SUBDIVISIONS } from '../data/subdivisions.js';
import { langForCountry, langForSubdivision } from '../lib/speech.js';
import { matchAnswer, normalize } from './fuzzy.js';

/**
 * Pure logic for Map Fill-In and Name-the-Highlighted quizzes.
 */

export function namingItems(map, scope = 'World', majorOnly = false) {
  if (map === 'world') {
    const list = countriesForScope(scope);
    return list.map((c) => ({
      id: c.id,
      name: c.name,
      accepted: acceptedNames(c),
      subregion: c.subregion || c.continent,
    }));
  }
  const units = SUBDIVISIONS[map] ?? [];
  const filtered = majorOnly ? units.filter((u) => u.major) : units;
  return filtered.map((u) => ({
    id: u.id,
    name: u.name,
    accepted: [u.name, ...(u.aliases ?? [])],
    subregion: REGIONS[map]?.name ?? map,
  }));
}

export function namingCardKey(map, id) {
  return map === 'world' ? `naming:${id}` : `naming:${map}:${id}`;
}

/**
 * Match a typed input against remaining items.
 * - `useFuzzy = false` (live typing): exact normalized match on name or any alias.
 * - `useFuzzy = true` (Enter key): also allows typo-tolerant match if unambiguous.
 */
export function matchNamingInput(guess, remaining, { useFuzzy = false, allPool = remaining } = {}) {
  const g = normalize(guess);
  if (!g) return null;

  for (const item of remaining) {
    if (item.accepted.some((a) => normalize(a) === g)) {
      return { item, status: 'exact' };
    }
  }
  if (!useFuzzy) return null;

  const allSpellings = allPool.flatMap((x) => x.accepted);
  let best = null;
  let bestDist = Infinity;
  for (const item of remaining) {
    const res = matchAnswer(guess, item.accepted, allSpellings.filter((s) => !item.accepted.includes(s)));
    if (res.status !== 'wrong' && (res.distance ?? 1) < bestDist) {
      bestDist = res.distance ?? 1;
      best = { item, status: res.status };
    }
  }
  return best;
}

function pickChoices(correct, allNames, count = 4) {
  const others = allNames.filter((n) => n !== correct);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const picks = [correct, ...others.slice(0, count - 1)];
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return picks;
}

/** Build a Review-compatible MCQ question from a `naming:<ISO3>` or `naming:<map>:<unitId>` key. */
export function namingQuestionFromKey(key) {
  const parts = key.split(':');
  if (parts[0] !== 'naming') return null;
  const isWorld = parts.length === 2;
  const map = isWorld ? 'world' : parts[1];
  const id = isWorld ? parts[1] : parts[2];
  const pool = namingItems(map);
  const item = pool.find((x) => x.id === id);
  if (!item) return null;

  const unit = map === 'world' ? 'country' : (REGIONS[map]?.unitLabel ?? 'region');
  const countryByName = map === 'world' ? new Map(COUNTRIES.map((c) => [c.name, c])) : null;
  const langFor = (name, subId) => (map === 'world' ? langForCountry(countryByName.get(name), 'country') : langForSubdivision(map, subId));
  const itemLang = langFor(item.name, item.id);
  const choices = pickChoices(item.name, pool.map((p) => p.name));
  const subByName = map !== 'world' ? new Map(pool.map((p) => [p.name, p.id])) : null;
  return {
    key,
    text: `Which ${unit} is highlighted?`,
    speakAnswerLang: itemLang,
    answer: item.name,
    accepted: item.accepted,
    competitors: map === 'world' ? COUNTRIES.flatMap(acceptedNames) : pool.flatMap((p) => p.accepted),
    choices,
    choiceLangs: choices.map((n) => langFor(n, subByName?.get(n))),
    mode: 'mcq',
    visual: { kind: 'map', map, highlight: item.id },
  };
}

export function namingLabel(key) {
  const parts = key.split(':');
  if (parts.length === 2) {
    const c = COUNTRY_BY_ID.get(parts[1]);
    return c ? `${c.name} (fill-in)` : key;
  }
  const u = SUBDIVISIONS[parts[1]]?.find((x) => x.id === parts[2]);
  return u ? `${u.name} (fill-in)` : key;
}
