import { describe, expect, it } from 'vitest';
import { PACKS, packCountries } from '../js/data/packs.js';
import { COUNTRY_BY_ID } from '../js/data/countries.js';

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
});
