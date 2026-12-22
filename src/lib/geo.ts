import { useEffect, useState } from 'react';
import { feature, neighbors } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryCollection, GeometryObject } from 'topojson-specification';

export type GeoName = 'world' | 'us' | 'mx' | 'ca' | 'in' | 'rivers';
export type GeoFeature = Feature<Geometry, { name?: string }> & { id: string; colorIdx?: number };

export const MAP_COLOR_COUNT = 6;

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Greedy graph colouring (largest degree first), balancing across all palette colours. */
export function colorGraph(adj: number[][], ids: string[], paletteSize = MAP_COLOR_COUNT): number[] {
  const n = ids.length;
  const colors = new Array<number>(n).fill(-1);
  const counts = new Array<number>(paletteSize).fill(0);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => adj[b].length - adj[a].length || a - b);
  for (const i of order) {
    const used = new Set<number>();
    for (const nb of adj[i]) {
      if (colors[nb] !== -1) used.add(colors[nb]);
    }
    const start = hashStr(ids[i]) % paletteSize;
    let pick = start;
    let bestCount = Infinity;
    for (let k = 0; k < paletteSize; k++) {
      const c = (start + k) % paletteSize;
      if (!used.has(c) && counts[c] < bestCount) {
        bestCount = counts[c];
        pick = c;
      }
    }
    colors[i] = pick;
    counts[pick]++;
  }
  return colors;
}

const OBJECT: Record<GeoName, string> = { world: 'countries', us: 'units', mx: 'units', ca: 'units', in: 'units', rivers: 'rivers' };
const cache = new Map<GeoName, Promise<GeoFeature[]>>();

export function loadGeo(name: GeoName): Promise<GeoFeature[]> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}geo/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load ${name}`);
        return r.json() as Promise<Topology>;
      })
      .then((topo) => {
        const obj = topo.objects[OBJECT[name]] as GeometryObject;
        const fc = feature(topo, obj) as unknown as FeatureCollection<Geometry, { name?: string }>;
        const ids = fc.features.map((f) => String(f.id));
        const colorIds =
          name !== 'rivers' && obj.type === 'GeometryCollection'
            ? colorGraph(neighbors((obj as GeometryCollection).geometries), ids)
            : null;
        return fc.features.map((f, i) => ({
          ...f,
          id: ids[i],
          colorIdx: colorIds ? colorIds[i] : undefined,
        })) as GeoFeature[];
      });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

export function useGeo(name: GeoName | null): GeoFeature[] | null {
  const [data, setData] = useState<{ name: GeoName; features: GeoFeature[] } | null>(null);
  useEffect(() => {
    if (!name) return;
    let alive = true;
    loadGeo(name).then((features) => alive && setData({ name, features }));
    return () => {
      alive = false;
    };
  }, [name]);
  return data && data.name === name ? data.features : null;
}
