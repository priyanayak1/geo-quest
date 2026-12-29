import { feature, neighbors } from 'topojson-client';

/**
 * TopoJSON loading + 6-colour atlas colouring.
 * @typedef {'world'|'us'|'mx'|'ca'|'in'|'rivers'} GeoName
 * @typedef {GeoJSON.Feature & { id: string, colorIdx?: number }} GeoFeature
 */

export const MAP_COLOR_COUNT = 6;

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Greedy graph colouring (largest degree first), balancing across all palette colours. */
export function colorGraph(adj, ids, paletteSize = MAP_COLOR_COUNT) {
  const n = ids.length;
  const colors = new Array(n).fill(-1);
  const counts = new Array(paletteSize).fill(0);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => adj[b].length - adj[a].length || a - b);
  for (const i of order) {
    const used = new Set();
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

const OBJECT = { world: 'countries', us: 'units', mx: 'units', ca: 'units', in: 'units', rivers: 'rivers' };
const cache = new Map();
const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';

/** Load a TopoJSON file from public/geo once and return its features (cached). */
export function loadGeo(name) {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`${BASE}geo/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load ${name}`);
        return r.json();
      })
      .then((topo) => {
        const obj = topo.objects[OBJECT[name] ?? 'units'];
        const fc = feature(topo, obj);
        const ids = fc.features.map((f) => String(f.id));
        const colorIds = name !== 'rivers' && obj.type === 'GeometryCollection' ? colorGraph(neighbors(obj.geometries), ids) : null;
        return fc.features.map((f, i) => ({ ...f, id: ids[i], colorIdx: colorIds ? colorIds[i] : undefined }));
      });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}
