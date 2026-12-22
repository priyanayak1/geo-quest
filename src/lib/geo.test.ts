import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { neighbors } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { colorGraph, MAP_COLOR_COUNT } from './geo';

const MAPS = [
  ['world', 'countries'],
  ['us', 'units'],
  ['mx', 'units'],
  ['ca', 'units'],
  ['in', 'units'],
] as const;

describe('atlas map graph colouring', () => {
  for (const [name, objKey] of MAPS) {
    it(`${name}: adjacent regions never share a colour and all ${MAP_COLOR_COUNT} colours are used`, () => {
      const topo = JSON.parse(fs.readFileSync(path.resolve('public/geo', `${name}.json`), 'utf8')) as Topology;
      const gc = topo.objects[objKey] as GeometryCollection;
      const adj = neighbors(gc.geometries);
      const ids = gc.geometries.map((g, i) => String(g.id ?? i));
      const colors = colorGraph(adj, ids);

      expect(colors).toHaveLength(ids.length);
      for (let i = 0; i < adj.length; i++) {
        expect(colors[i]).toBeGreaterThanOrEqual(0);
        expect(colors[i]).toBeLessThan(MAP_COLOR_COUNT);
        for (const nb of adj[i]) {
          expect(colors[i], `${name}: ${ids[i]} and ${ids[nb]} share colour ${colors[i]}`).not.toBe(colors[nb]);
        }
      }
      expect(new Set(colors).size).toBe(MAP_COLOR_COUNT);
    });
  }
});
