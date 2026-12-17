import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import { FUN_FACTS } from '../data/funFacts';
import {
  ATLAS_SECONDS, COUNTRIES_BY_LETTER, botPick, checkAtlasGuess, requiredLetter, turnPoints,
  makeHop, hopQuality, hopSolved, hopScore, shortestPath, BORDER_GRAPH, bfs,
} from './games';
import { seeded } from './srs';

const C = (id: string) => COUNTRY_BY_ID.get(id)!;

describe('atlas', () => {
  it('uses the last letter of the previous country', () => {
    expect(requiredLetter(C('PER'), new Set(['PER']))).toEqual({ letter: 'U', depth: 0 });
  });
  it('falls back to second-to-last letter when a letter is exhausted', () => {
    // Use up every country starting with "Y" (Yemen only) and check Germany → "N"... use a Y-ending country
    const used = new Set(['ITA', ...COUNTRIES_BY_LETTER['Y'].map((c) => c.id)]);
    // Italy ends with Y; Y is exhausted so we move to L
    expect(requiredLetter(C('ITA'), used)).toEqual({ letter: 'L', depth: 1 });
  });
  it('gives a free pick when no letter works, and only ends when every country is used', () => {
    // Everything is used except Kenya: no P/E/R/U countries remain after Peru → free pick
    const used = new Set(COUNTRIES.filter((c) => c.id !== 'KEN').map((c) => c.id));
    expect(requiredLetter(C('PER'), used)).toMatchObject({ letter: '*', free: true });
    expect(checkAtlasGuess('Kenya', '*', used).ok).toBe(true);
    used.add('KEN');
    expect(requiredLetter(C('KEN'), used)).toBeNull();
  });
  it('a full bot-vs-bot game names every country', () => {
    const rand = seeded(7);
    const used = new Set<string>();
    let prev = null as ReturnType<typeof C> | null;
    for (let req = requiredLetter(prev, used); req; req = requiredLetter(prev, used)) {
      const pick = botPick(req.letter, used, used.size % 2 ? 'hard' : 'medium', rand)!;
      expect(pick).toBeTruthy();
      used.add(pick.id);
      prev = pick;
    }
    expect(used.size).toBe(COUNTRIES.length);
  });
  it('validates letters, repeats and typos', () => {
    const used = new Set(['PER']);
    expect(checkAtlasGuess('Uganda', 'U', used).ok).toBe(true);
    expect(checkAtlasGuess('Ugnada', 'U', used).ok).toBe(true);
    expect(checkAtlasGuess('Peru', 'P', used)).toMatchObject({ ok: false, reason: 'used' });
    expect(checkAtlasGuess('Kenya', 'U', used)).toMatchObject({ ok: false, reason: 'letter' });
    expect(checkAtlasGuess('Narnia', 'N', used)).toMatchObject({ ok: false, reason: 'unknown' });
  });
  it('scores faster answers higher, adds capital bonus, halves for hints', () => {
    expect(turnPoints(ATLAS_SECONDS, false, false)).toBe(100);
    expect(turnPoints(0, false, false)).toBe(10);
    expect(turnPoints(ATLAS_SECONDS, false, true)).toBe(130);
    expect(turnPoints(ATLAS_SECONDS, true, true)).toBe(65);
  });
  it('bot plays a valid unused country', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const pick = botPick('A', new Set(['AFG']), level, seeded(level.length))!;
      expect(pick.name.startsWith('A')).toBe(true);
      expect(pick.id).not.toBe('AFG');
    }
  });
});

describe('fun facts', () => {
  it('has a fact for every country that never names it', () => {
    for (const c of COUNTRY_BY_ID.values()) {
      const f = FUN_FACTS[c.id];
      expect(f, c.id).toBeTruthy();
      expect(f.toLowerCase().includes(c.name.toLowerCase()), c.id).toBe(false);
    }
  });
});

describe('country hop', () => {
  it('border graph is symmetric', () => {
    for (const [a, ns] of BORDER_GRAPH) for (const b of ns) expect(BORDER_GRAPH.get(b)).toContain(a);
  });
  it('finds shortest paths', () => {
    expect(shortestPath('FRA', 'POL')).toEqual(['FRA', 'DEU', 'POL']);
    expect(shortestPath('ESP', 'PRT')).toEqual(['ESP', 'PRT']);
    expect(shortestPath('FRA', 'USA')).toBeNull();
  });
  it('generates puzzles in the requested range', () => {
    const rand = seeded(42);
    for (let i = 0; i < 20; i++) {
      const p = makeHop('medium', rand);
      expect(p.distance).toBe(4);
      expect(p.optimal).toHaveLength(5);
    }
  });
  it('classifies guesses and detects solutions', () => {
    const p = { start: 'FRA', end: 'POL', distance: 2, optimal: ['FRA', 'DEU', 'POL'], distFromStart: bfs('FRA'), distFromEnd: bfs('POL') };
    expect(hopQuality(p, 'DEU')).toBe('perfect');
    expect(hopQuality(p, 'CZE')).toBe('near'); // FRA→DEU→CZE→POL is one longer
    expect(hopQuality(p, 'PRT')).toBe('off');
    expect(hopSolved(p, ['ESP'])).toBeNull();
    expect(hopSolved(p, ['ESP', 'DEU'])).toEqual(['FRA', 'DEU', 'POL']);
  });
  it('scores perfect routes 100 and deducts extras', () => {
    const p = makeHop('easy', seeded(7));
    expect(hopScore(p, p.distance - 1)).toBe(100);
    expect(hopScore(p, p.distance + 1)).toBe(80);
    expect(hopSolved(p, p.optimal.slice(1, -1))).not.toBeNull();
    expect(hopQuality(p, p.optimal[1])).toBe('perfect');
  });
});
