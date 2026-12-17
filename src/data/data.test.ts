import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { COUNTRIES } from './countries';
import { SUBDIVISIONS, type RegionKey } from './subdivisions';
import { RIVERS } from './rivers';
import { K_PROMPTS } from './krillion';

const root = resolve(__dirname, '../..');
const topo = (name: string) => JSON.parse(readFileSync(resolve(root, 'public/geo', `${name}.json`), 'utf8'));
const ids = (name: string, obj: string) => new Set<string>(topo(name).objects[obj].geometries.map((g: { id: string }) => g.id));

describe('countries', () => {
  it('has 197 countries with capitals, continents and flags', () => {
    expect(COUNTRIES).toHaveLength(197);
    for (const c of COUNTRIES) {
      expect(c.capitals.length, c.name).toBeGreaterThan(0);
      expect(c.continent, c.name).toBeTruthy();
      expect(existsSync(resolve(root, 'node_modules/flag-icons/flags/4x3', `${c.iso2}.svg`)), c.name).toBe(true);
    }
  });
  it('every country except Tuvalu has a world map shape', () => {
    const shapes = ids('world', 'countries');
    const missing = COUNTRIES.filter((c) => !shapes.has(c.id)).map((c) => c.id);
    expect(missing).toEqual(['TUV']);
  });
});

describe('subdivisions', () => {
  const expected: Record<RegionKey, number> = { us: 50, mx: 32, ca: 13, in: 36 };
  for (const key of Object.keys(expected) as RegionKey[]) {
    it(`${key} has every unit with a capital and a shape`, () => {
      const shapes = ids(key, 'units');
      expect(SUBDIVISIONS[key]).toHaveLength(expected[key]);
      for (const s of SUBDIVISIONS[key]) {
        expect(s.capital, s.name).toBeTruthy();
        expect(shapes.has(s.id), `${s.id} shape`).toBe(true);
      }
    });
  }
});

describe('rivers', () => {
  it('every river has a shape, fun facts and valid countries', () => {
    const shapes = ids('rivers', 'rivers');
    const cids = new Set(COUNTRIES.map((c) => c.id));
    for (const r of RIVERS) {
      expect(shapes.has(r.id), r.id).toBe(true);
      expect(r.funFacts.length, r.id).toBeGreaterThanOrEqual(2);
      for (const c of r.countries) expect(cids.has(c), `${r.id}:${c}`).toBe(true);
    }
  });
});

describe('krillion prompts', () => {
  it('has a big bank of prompts with unique answers', () => {
    expect(K_PROMPTS.length).toBeGreaterThanOrEqual(120);
    const pids = new Set<string>();
    for (const p of K_PROMPTS) {
      expect(pids.has(p.id), p.id).toBe(false);
      pids.add(p.id);
      const names = p.answers.map((a) => a.name);
      expect(new Set(names).size, p.id).toBe(names.length);
    }
  });
});
