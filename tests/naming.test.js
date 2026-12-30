import { describe, it, expect } from 'vitest';
import { REGIONS } from '../js/data/subdivisions.js';
import { normalize } from '../js/engine/fuzzy.js';
import { matchNamingInput, namingItems, namingLabel, namingQuestionFromKey } from '../js/engine/naming.js';

describe('naming engine', () => {
  it('resolves common country aliases', () => {
    const world = namingItems('world', 'World');
    expect(matchNamingInput('USA', world)?.item.id).toBe('USA');
    expect(matchNamingInput('UK', world)?.item.id).toBe('GBR');
    expect(matchNamingInput('DRC', world)?.item.id).toBe('COD');
    expect(matchNamingInput('Ivory Coast', world)?.item.id).toBe('CIV');
    expect(matchNamingInput('Czechia', world)?.item.id).toBe('CZE');
  });

  it('matches every unit on every map by its own name', () => {
    for (const map of ['world', ...Object.keys(REGIONS)]) {
      const items = namingItems(map);
      expect(items.length).toBeGreaterThan(0);
      for (const it of items) {
        const res = matchNamingInput(it.name, items);
        expect(res, `${map} ${it.id} (${it.name})`).not.toBeNull();
        expect(res.item.id).toBe(it.id);
      }
    }
  });

  it('has no duplicate primary names within any single map', () => {
    for (const map of ['world', ...Object.keys(REGIONS)]) {
      const items = namingItems(map);
      const seen = new Map();
      for (const it of items) {
        const n = it.name.trim().toLowerCase();
        const prev = seen.get(n);
        expect(prev && prev !== it.id, `Duplicate "${n}" on ${map}: ${prev} vs ${it.id}`).toBeFalsy();
        seen.set(n, it.id);
      }
    }
  });

  it('builds review questions and labels for naming keys', () => {
    const q1 = namingQuestionFromKey('naming:FRA');
    expect(q1.answer).toBe('France');
    expect(q1.choices).toContain('France');
    expect(namingLabel('naming:FRA')).toBe('France (fill-in)');

    const q2 = namingQuestionFromKey('naming:us:US-CA');
    expect(q2.answer).toBe('California');
    expect(namingLabel('naming:us:US-CA')).toBe('California (fill-in)');
  });
});
