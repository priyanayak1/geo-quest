import { describe, expect, it } from 'vitest';
import { CITY_SCOPES, WORLD_CITIES } from '../js/data/worldFeatures.js';
import { cityItems, cityQuestion, labelForKey, questionFromKey } from '../js/engine/quizBuilder.js';

describe('World Cities quiz mode', () => {
  it('has 35 unique cities with valid coordinates and scopes', () => {
    expect(WORLD_CITIES.length).toBe(35);
    const ids = new Set(WORLD_CITIES.map((c) => c.id));
    expect(ids.size).toBe(WORLD_CITIES.length);
    for (const c of WORLD_CITIES) {
      expect(c.coords).toHaveLength(2);
      expect(c.coords[0]).toBeGreaterThanOrEqual(-180);
      expect(c.coords[0]).toBeLessThanOrEqual(180);
      expect(c.coords[1]).toBeGreaterThanOrEqual(-85);
      expect(c.coords[1]).toBeLessThanOrEqual(85);
    }
    const regionalSum = CITY_SCOPES.filter((s) => s.id !== 'All').reduce((n, s) => n + cityItems(s.id).length, 0);
    expect(regionalSum).toBe(WORLD_CITIES.length);
  });

  it('builds click, mcq, and type questions with city:<id> SRS keys', () => {
    const pool = cityItems('Americas');
    const sanJuan = pool.find((c) => c.id === 'san-juan');
    expect(sanJuan).toBeDefined();

    const clickQ = cityQuestion(sanJuan, pool, 'click', { showFlag: true, scopeId: 'Americas' });
    expect(clickQ.key).toBe('city:san-juan');
    expect(clickQ.mode).toBe('click');
    expect(clickQ.promptFlag).toBe('pr');
    expect(clickQ.visual.kind).toBe('overlay');
    expect(clickQ.visual.overlayKind).toBe('city');
    expect(clickQ.visual.target).toBe('san-juan');

    const mcqQ = cityQuestion(sanJuan, pool, 'mcq', { scopeId: 'Americas' });
    expect(mcqQ.choices).toHaveLength(4);
    expect(mcqQ.choices).toContain('San Juan');
    expect(mcqQ.visual.highlight).toBe('san-juan');

    const typeQ = cityQuestion(WORLD_CITIES.find((c) => c.id === 'mexico-city'), WORLD_CITIES, 'type');
    expect(typeQ.accepted).toContain('CDMX');
  });

  it('round-trips city:<id> keys in Review and Progress labels', () => {
    const q = questionFromKey('city:tokyo');
    expect(q).not.toBeNull();
    expect(q.key).toBe('city:tokyo');
    expect(q.answer).toBe('Tokyo');
    expect(labelForKey('city:tokyo')).toBe('Tokyo (city)');
  });
});
