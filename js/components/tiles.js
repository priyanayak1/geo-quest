/**
 * Satellite imagery under the SVG map (Esri World Imagery, Web Mercator tiles).
 *
 * The map's projection must be d3 geoMercator (optionally rotated in longitude), so that
 * tile (z, x, y) lines up exactly with the vector borders. Tiles live inside the zoomed <g>,
 * in projection units, and the zoom level is picked so tiles are about 256 screen px:
 * zoom in and sharper tiles stream in on top of a low-res base layer, so there are no blank gaps.
 */
import { h } from '../lib/dom.js';

export const TILE_URL = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
export const TILE_ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics';
const MAX_Z = 17;

/**
 * @param {{ onStatus?: (ok: boolean) => void }} [opts]
 */
export function createTileLayer({ onStatus } = {}) {
  const base = h('g', { class: 'tiles base' });
  const detail = h('g', { class: 'tiles detail' });
  const el = h('g', { class: 'tile-layer', 'aria-hidden': 'true' }, base, detail);
  /** @type {Map<string, SVGImageElement>} */
  const cache = new Map();
  let loaded = 0;
  let failed = 0;
  let geom = null; // { s, tx, ty, rot }

  function tileEl(z, i, j, n, size) {
    const xi = ((i % n) + n) % n; // wrap around the antimeridian
    const key = `${z}/${i}/${j}`;
    let img = cache.get(key);
    if (!img) {
      const { s, tx, ty, rot } = geom;
      const lon = -180 + (i * 360) / n + rot;
      const x = tx + s * (lon * Math.PI) / 180;
      const y = ty - Math.PI * s + j * size;
      const pad = size * 0.004; // hide hairline seams between tiles
      img = h('svg:image', { x: x - pad, y: y - pad, width: size + 2 * pad, height: size + 2 * pad, preserveAspectRatio: 'none' });
      img.addEventListener('load', () => {
        img.classList.add('in');
        if (++loaded === 1) onStatus?.(true);
      }, { once: true });
      img.addEventListener('error', () => {
        img.remove();
        if (++failed >= 6 && loaded === 0) onStatus?.(false);
      }, { once: true });
      img.setAttribute('href', TILE_URL(z, xi, j));
      cache.set(key, img);
    }
    return img;
  }

  /** Tiles of zoom z covering the projected rectangle [x0,x1]×[y0,y1]. */
  function tilesFor(z, x0, y0, x1, y1) {
    const { s, tx, ty, rot } = geom;
    const n = 2 ** z;
    const size = (2 * Math.PI * s) / n;
    const lonAt = (x) => ((x - tx) / s) * (180 / Math.PI) - rot;
    const i0 = Math.floor(((lonAt(x0) + 180) / 360) * n);
    const i1 = Math.floor(((lonAt(x1) + 180) / 360) * n);
    const top = ty - Math.PI * s;
    const j0 = Math.max(0, Math.floor((y0 - top) / size));
    const j1 = Math.min(n - 1, Math.floor((y1 - top) / size));
    const out = [];
    if (i1 - i0 > 64 || j1 - j0 > 64) return out; // safety
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(tileEl(z, i, j, n, size));
    return out;
  }

  return {
    el,
    /** Call when the projection changes (new map). */
    setProjection(proj, rot = 0) {
      const [tx, ty] = proj.translate();
      geom = { s: proj.scale(), tx, ty, rot };
      cache.clear();
      base.replaceChildren();
      detail.replaceChildren();
    },
    /**
     * @param {{x:number,y:number,k:number}} t   current zoom transform
     * @param {[number, number, number, number]} view   visible area in SVG user units (x0, y0, x1, y1)
     * @param {number} pxPerUnit   screen px per SVG user unit at k = 1
     */
    render(t, view, pxPerUnit) {
      if (!geom || !(pxPerUnit > 0)) return;
      const [u0, v0, u1, v1] = view;
      const x0 = (u0 - t.x) / t.k, x1 = (u1 - t.x) / t.k;
      const y0 = (v0 - t.y) / t.k, y1 = (v1 - t.y) / t.k;
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      const zFor = (k, d) => Math.max(1, Math.min(MAX_Z, Math.round(Math.log2((2 * Math.PI * geom.s * k * pxPerUnit * d) / 256))));
      const zb = Math.max(1, Math.min(zFor(1, 1), 6));
      const zd = zFor(t.k, dpr);
      base.replaceChildren(...tilesFor(zb, x0, y0, x1, y1));
      detail.replaceChildren(...(zd > zb ? tilesFor(zd, x0, y0, x1, y1) : []));
      if (cache.size > 600) {
        // drop off-screen tiles to keep memory in check
        for (const [key, img] of cache) if (!img.isConnected) cache.delete(key);
      }
    },
  };
}
