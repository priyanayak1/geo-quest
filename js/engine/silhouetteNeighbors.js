import { COUNTRIES, COUNTRY_BY_ID, acceptedNames } from '../data/countries.js';
import { FUN_FACTS } from '../data/funFacts.js';
import { langForCountry } from '../lib/speech.js';

function pickOtherNames(excludeSet, count = 3) {
  const pool = COUNTRIES.filter((c) => !excludeSet.has(c.id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Build a Review-compatible MCQ question for `silhouette:<ISO3>`. */
export function silhouetteQuestionFromKey(key) {
  const [, id] = key.split(':');
  const c = COUNTRY_BY_ID.get(id);
  if (!c) return null;
  const sameCont = COUNTRIES.filter((x) => x.id !== c.id && x.continent === c.continent);
  const distractors = shuffled(sameCont.length >= 3 ? sameCont : pickOtherNames(new Set([c.id]), 6)).slice(0, 3);
  const choices = shuffled([c, ...distractors]);
  return {
    key,
    text: 'Which country is highlighted?',
    speakAnswerLang: langForCountry(c, 'country'),
    answer: c.name,
    accepted: acceptedNames(c),
    competitors: COUNTRIES.flatMap(acceptedNames),
    choices: choices.map((x) => x.name),
    choiceLangs: choices.map((x) => langForCountry(x, 'country')),
    mode: 'mcq',
    visual: { kind: 'map', map: 'world', continent: c.continent, highlight: c.id },
    fact: FUN_FACTS[c.id],
  };
}

/** Build a Review-compatible MCQ question for `neighbors:<ISO3>`. */
export function neighborsQuestionFromKey(key) {
  const [, id] = key.split(':');
  const c = COUNTRY_BY_ID.get(id);
  if (!c || !c.borders?.length) return null;
  const neighborId = c.borders.find((b) => COUNTRY_BY_ID.has(b));
  const neighbor = neighborId ? COUNTRY_BY_ID.get(neighborId) : null;
  if (!neighbor) return null;

  const exclude = new Set([c.id, ...c.borders]);
  const distractors = pickOtherNames(exclude, 3);
  const choices = shuffled([neighbor, ...distractors]);
  return {
    key,
    text: `Which of these shares a land border with ${c.name}?`,
    speakPrompt: c.name,
    speakPromptLang: langForCountry(c, 'country'),
    speakAnswerLang: langForCountry(neighbor, 'country'),
    answer: neighbor.name,
    accepted: acceptedNames(neighbor),
    choices: choices.map((x) => x.name),
    choiceLangs: choices.map((x) => langForCountry(x, 'country')),
    mode: 'mcq',
    visual: { kind: 'map', map: 'world', continent: c.continent, highlight: c.id },
    fact: FUN_FACTS[c.id],
  };
}

export function silhouetteNeighborsLabel(key) {
  const [kind, id] = key.split(':');
  const c = COUNTRY_BY_ID.get(id);
  if (!c) return key;
  return kind === 'silhouette' ? `${c.name} (silhouette)` : `Neighbors of ${c.name}`;
}
