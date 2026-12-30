import { describe, expect, it } from 'vitest';
import { COUNTRIES, acceptedCapitals } from '../js/data/countries.js';
import { REGIONS, SUBDIVISIONS } from '../js/data/subdivisions.js';
import { capitalQuestion, stateCapitalQuestion } from '../js/engine/quizBuilder.js';
import { normalize } from '../js/engine/fuzzy.js';
import CITIES from '../js/data/cities.json';

const DATA = CITIES;

describe('capital MCQ options are real cities from the same place', () => {
  it('every country: 4 distinct options, exactly one correct, others from that country when possible', () => {
    for (const c of COUNTRIES) {
      const q = capitalQuestion(c, 'country-to-capital', 'mcq');
      const ch = q.choices;
      expect(ch).toHaveLength(4);
      expect(new Set(ch.map(normalize)).size).toBe(4);
      const accepted = new Set(acceptedCapitals(c).map(normalize));
      expect(ch.filter((x) => accepted.has(normalize(x)))).toHaveLength(1);
      const local = new Set((DATA.countries[c.id] ?? []).map(normalize));
      const wrong = ch.filter((x) => !accepted.has(normalize(x)));
      if (local.size >= 3) expect(wrong.every((x) => local.has(normalize(x)))).toBe(true);
    }
  });
  it('every state/province: 4 distinct options with in-state cities when available', () => {
    for (const r of Object.keys(REGIONS)) {
      if (REGIONS[r].noCapitalBonus) continue;
      for (const s of SUBDIVISIONS[r]) {
        const q = stateCapitalQuestion(r, s, 'mcq');
        const ch = q.choices;
        expect(ch).toHaveLength(4);
        expect(new Set(ch.map(normalize)).size).toBe(4);
        expect(ch).toContain(s.capital);
        const local = new Set((DATA.states[s.id] ?? []).map(normalize));
        if (['us', 'mx', 'ca', 'in'].includes(r)) expect(local.size, s.id).toBeGreaterThanOrEqual(3);
        if (local.size >= 3) {
          expect(ch.filter((x) => x !== s.capital).every((x) => local.has(normalize(x)))).toBe(true);
        }
      }
    }
  });
});
