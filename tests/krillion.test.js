import { describe, it, expect } from 'vitest';
import { COUNTRIES } from '../js/data/countries.js';
import { ALL_PLACE_NAMES, K_PROMPTS, K_PROMPT_BY_ID } from '../js/data/krillion.js';
import KRILLION_FAME from '../js/data/krillionFame.json';
import { matchAmong } from '../js/engine/fuzzy.js';
import { dailyRound, finalPoints } from '../js/engine/krillionScoring.js';

describe('Krillion v2 data & scoring', () => {
  it('covers every country in krillionFame.json with 0-100 values', () => {
    for (const c of COUNTRIES) {
      expect(KRILLION_FAME[c.id], `Missing fame for ${c.id}`).toBeTypeOf('number');
      expect(KRILLION_FAME[c.id]).toBeGreaterThanOrEqual(0);
      expect(KRILLION_FAME[c.id]).toBeLessThanOrEqual(100);
    }
  });

  it('has accurate lists with >= 3 answers, no duplicates, and valid Alps/Euro fixes', () => {
    expect(K_PROMPTS.length).toBeGreaterThan(100);
    for (const p of K_PROMPTS) {
      expect(p.answers.length, p.id).toBeGreaterThanOrEqual(3);
      const seen = new Set();
      for (const a of p.answers) {
        const k = a.name.toLowerCase();
        expect(seen.has(k), `Duplicate "${a.name}" in ${p.id}`).toBe(false);
        seen.add(k);
      }
    }
    const alps = K_PROMPT_BY_ID.get('alps');
    expect(alps.answers.map((a) => a.name)).not.toContain('Monaco');
    const euro = K_PROMPT_BY_ID.get('euro');
    expect(euro.answers.map((a) => a.name)).toContain('Kosovo');
    expect(euro.answers.map((a) => a.name)).toContain('Montenegro');
  });

  it('resolves answer names and aliases via matchAmong on key prompts', () => {
    const sample = K_PROMPTS.slice(0, 15);
    for (const p of sample) {
      for (const a of p.answers.slice(0, 5)) {
        const res = matchAmong(a.name, p.answers, ALL_PLACE_NAMES);
        expect(res.index, `${p.id}: ${a.name}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('selects dailyRound deterministically per date and scores 1-100', () => {
    const r1 = dailyRound('2026-12-30');
    const r2 = dailyRound('2026-12-30');
    expect(r1.map((p) => p.id)).toEqual(r2.map((p) => p.id));
    expect(r1.length).toBe(7);
    const pts = finalPoints(r1[0], 0);
    expect(pts).toBeGreaterThanOrEqual(1);
    expect(pts).toBeLessThanOrEqual(100);
  });
});
