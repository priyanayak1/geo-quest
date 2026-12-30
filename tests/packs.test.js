import { describe, expect, it } from 'vitest';
import { PACKS, countriesForScope, packCountries } from '../js/data/packs.js';
import { COUNTRIES, COUNTRY_BY_ID } from '../js/data/countries.js';
import { capitalQuestion, mapItems } from '../js/engine/quizBuilder.js';

describe('themed packs', () => {
  it('every id is a real country and there are no duplicates', () => {
    for (const p of PACKS) {
      for (const id of p.ids) expect(COUNTRY_BY_ID.has(id), `${p.key}: ${id}`).toBe(true);
      expect(new Set(p.ids).size, p.key).toBe(p.ids.length);
      expect(packCountries(p.key)).toHaveLength(p.ids.length);
    }
  });
  it('keys are unique and sizes look right', () => {
    expect(new Set(PACKS.map((p) => p.key)).size).toBe(PACKS.length);
    const size = (k) => PACKS.find((p) => p.key === k).ids.length;
    expect(size('pack:g20')).toBe(19); // 19 countries (+ EU/AU, which aren't countries)
    expect(size('pack:largest30')).toBe(30);
    expect(size('pack:smallest30')).toBe(30);
  });
  it('countriesForScope and mapItems resolve themed packs cleanly', () => {
    expect(countriesForScope('pack:caribbean')).toHaveLength(13);
    expect(mapItems('world', 'pack:mediterranean')).toHaveLength(21);
    expect(countriesForScope('World')).toHaveLength(COUNTRIES.length);
  });
  it('capitalQuestion nearby capitals mode picks real capitals from neighboring/regional countries', () => {
    const kgz = COUNTRY_BY_ID.get('KGZ');
    const q = capitalQuestion(kgz, 'country-to-capital', 'mcq', 'capitals');
    const allCapitals = new Set(COUNTRIES.map((c) => c.capitals[0]));
    expect(q.choices).toHaveLength(4);
    expect(q.choices).toContain('Bishkek');
    for (const ch of q.choices) expect(allCapitals.has(ch), ch).toBe(true);
  });
});
