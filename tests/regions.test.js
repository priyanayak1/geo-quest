import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { feature } from 'topojson-client';
import { REGIONS, SUBDIVISIONS } from '../js/data/subdivisions.js';
import UNITS from '../js/data/regionUnits.json';

const ROOT = resolve(__dirname, '..');
const shapes = (key) => {
  const topo = JSON.parse(readFileSync(resolve(ROOT, `public/geo/${key}.json`), 'utf8'));
  return feature(topo, topo.objects.units).features.map((f) => String(f.id));
};

describe('region maps', () => {
  it('every registered region has shapes matching its units, with capitals', () => {
    for (const key of Object.keys(REGIONS)) {
      const ids = new Set(shapes(key));
      const units = SUBDIVISIONS[key];
      expect(units?.length, key).toBeGreaterThan(0);
      for (const u of units) {
        expect(ids.has(u.id), `${key}: no shape for ${u.id}`).toBe(true);
        expect(u.capital, `${key}: ${u.id} has no capital`).toBeTruthy();
      }
      expect(REGIONS[key].country).toMatch(/^[A-Z]{3}$/);
      expect(typeof REGIONS[key].rot).toBe('number');
    }
  });
  it('converted GeoAtlas maps have unique ISO-style ids that match regionUnits.json', () => {
    for (const [key, units] of Object.entries(UNITS)) {
      const ids = shapes(key);
      expect(new Set(ids).size, key).toBe(ids.length);
      expect(new Set(ids)).toEqual(new Set(units.map((u) => u.id)));
      for (const id of ids) expect(id, key).toMatch(/^[A-Z]{2}-[A-Z0-9]+$/);
    }
  });
  it('registers all 11 regions including Puerto Rico (78 municipalities, 20 major)', () => {
    for (const key of ['us', 'mx', 'pr', 'ca', 'br', 'in', 'au', 'cn', 'de', 'es', 'jp']) {
      expect(REGIONS[key], key).toBeTruthy();
      expect(SUBDIVISIONS[key]?.length, key).toBeGreaterThan(0);
    }
    expect(SUBDIVISIONS.pr).toHaveLength(78);
    expect(SUBDIVISIONS.pr.filter((u) => u.major)).toHaveLength(20);
  });
});
