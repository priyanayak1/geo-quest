import { geoMercator, geoPath, geoGraticule10, geoArea } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import { loadGeo } from '../lib/geo.js';
import { h } from '../lib/dom.js';
import { COUNTRY_BY_ID } from '../data/countries.js';
import { PACK_BY_KEY } from '../data/packs.js';
import { REGIONS } from '../data/subdivisions.js';
import { store } from '../store/progress.js';
import { createTileLayer, TILE_ATTRIBUTION } from './tiles.js';
import { buildOverlayLayer } from './mapOverlays.js';

/**
 * Interactive SVG map with zoom/pan (mouse, wheel, pinch), highlights and tap-to-answer.
 *
 *   const m = createGeoMap({ map: 'world', onPick: (id) => ..., marks: { FRA: 'ok' } });
 *   parent.append(m.el);
 *   m.update({ marks: {...}, focusId: 'FRA' });   // cheap: only re-applies classes / zoom
 *   m.destroy();
 *
 * @typedef {'hl'|'ok'|'miss'|'reveal'|'done'} MarkState
 * @typedef {Object} GeoMapOptions
 * @property {'world'|'us'|'mx'|'ca'|'in'} map
 * @property {string} [continent]               zoom the world map to a continent ('World' = whole map)
 * @property {number[]} [box]                   custom [lon0, lat0, lon1, lat1] framing box for world map
 * @property {Array<{id:string,name:string,coords:[number,number],line?:[number,number][],radius?:number}>} [overlays]
 * @property {'city'|'landmark'|'water'|'mountain'|'desert'} [overlayKind]
 * @property {Record<string, MarkState>} [marks]
 * @property {Record<string, string>} [fills]   custom CSS fill per unit (turns off the 6-colour palette)
 * @property {(id: string) => void} [onPick]
 * @property {Set<string>} [clickable]          restrict clickable units (others drawn as context)
 * @property {string} [riverId]
 * @property {string} [focusId]
 * @property {string} [label]
 * @property {string[]} [fitIds]                fit the world map to these countries
 * @property {{ id: string, text: string, tone?: 'start'|'end'|'plain' }[]} [labels]
 * @property {boolean} [colorful]               6-colour atlas palette (default: true when `fills` is omitted)
 */

const W = 960;
/** Height of the drawing per map, so each map keeps its natural shape (India is portrait). */
const HEIGHT = { world: 500, us: 600, mx: 620, pr: 380, ca: 760, br: 660, in: 1040, au: 560, cn: 640, de: 760, es: 520, jp: 760 };
const CONTINENT_H = 640;

/** Units smaller than this (projected px²) on country maps get a ring to make them clickable. */
const RING_MAX_AREA = 160;
/** Where to put the ring when the largest piece isn't the best-known one ([lon, lat]). */
const RING_PIN = { 'IN-PY': [79.81, 11.93] };
/** Island territories: every island gets its own small ring (+ a dot, since many are too small for the map data). [lon, lat] */
const ISLANDS = {
  'IN-LD': [
    [72.64, 10.57], [72.18, 10.86], [73.05, 8.28], [72.73, 11.12], [73.67, 10.81],
    [72.78, 11.22], [73.0, 11.48], [72.71, 11.69], [72.19, 11.6], [73.64, 10.07],
  ],
  'IN-AN': [
    [92.95, 13.2], [92.85, 12.5], [92.7, 11.7], [93.0, 11.97], [92.55, 10.65],
    [92.78, 9.17], [93.55, 8.05], [93.4, 7.95], [93.85, 7.0],
  ],
};

const CONTINENT_BOX = {
  Africa: { box: [-20, -36, 53, 38] },
  Asia: { box: [25, -11, 150, 56] },
  Europe: { box: [-25, 34, 45, 71] },
  'North America': { box: [-170, 6, -52, 72] },
  'South America': { box: [-83, -56, -33, 13] },
  Oceania: { box: [110, -48, 195, 8], rotate: -160 },
};

/** On touch screens, anything smaller than this on screen is zoomed into before it can be picked. */
const MIN_TAP_PX = 18;

function boxGeo([x0, y0, x1, y1]) {
  return { type: 'MultiPoint', coordinates: [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]] };
}

function heightFor(o) {
  if (o.map !== 'world') return HEIGHT[o.map] ?? 600;
  if (o.box || o.fitIds?.length || o.riverId || (o.continent && o.continent !== 'World')) return CONTINENT_H;
  return HEIGHT.world;
}


/**
 * Every map uses Web Mercator (like Google Maps) so satellite tiles line up with the borders.
 * Returns { proj, rot, H }: the drawing height follows the area's real shape.
 */
function makeProjection(o, features, river) {
  const pad = 14;
  let rot = 0;
  let fit;
  if (o.map !== 'world') {
    rot = REGIONS[o.map]?.rot ?? 0; // keeps e.g. Alaska's Aleutians from being split at 180°
    fit = { type: 'FeatureCollection', features };
  } else if (o.box) {
    rot = -(o.box[0] + o.box[2]) / 2;
    fit = boxGeo(o.box);
  } else if (o.fitIds && o.fitIds.length) {
    const pts = o.fitIds.map((id) => COUNTRY_BY_ID.get(id)).filter(Boolean).map((c) => [c.latlng[1], c.latlng[0]]);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const padX = Math.max(8, spanX * 0.35);
    const padY = Math.max(6, spanY * 0.35);
    const box = [Math.min(...xs) - padX, Math.max(-70, Math.min(...ys) - padY), Math.max(...xs) + padX, Math.min(80, Math.max(...ys) + padY)];
    rot = -(box[0] + box[2]) / 2;
    fit = boxGeo(box);
  } else if (river) {
    fit = river;
    const b = geoPath().bounds(river);
    rot = -(b[0][0] + b[1][0]) / 2;
  } else if (o.continent && o.continent !== 'World') {
    const cb = CONTINENT_BOX[o.continent] ?? (PACK_BY_KEY.get(o.continent)?.box ? { box: PACK_BY_KEY.get(o.continent).box } : null);
    if (cb) {
      rot = cb.rotate ?? -(cb.box[0] + cb.box[2]) / 2;
      fit = boxGeo(cb.box);
    } else {
      fit = boxGeo([-180, -57, 180, 78]);
    }
  } else {
    fit = boxGeo([-180, -57, 180, 78]);
  }
  const p = geoMercator().rotate([rot, 0]).fitWidth(W - 2 * pad, fit);
  const b = geoPath(p).bounds(fit);
  // Rivers and route maps sit above a question card, so keep them landscape-ish
  const maxH = river || o.fitIds?.length ? 560 : 1100;
  const H = Math.round(Math.max(380, Math.min(maxH, b[1][1] - b[0][1] + 2 * pad)));
  p.fitExtent([[pad, pad], [W - pad, H - pad]], fit);
  return { proj: p, rot, H };
}

const structuralKey = (o) => [
  o.map,
  o.continent ?? '',
  o.riverId ?? '',
  (o.fitIds ?? []).join(','),
  (o.box ?? []).join(','),
  o.overlayKind ?? '',
  (o.overlays ?? []).map((x) => x.id).join(','),
].join('|');

/** @param {GeoMapOptions} initial */
export function createGeoMap(initial) {
  /** @type {GeoMapOptions} */
  let o = { marks: {}, ...initial };
  let built = null; // { key, H, proj, path, features, units: Map<id, Element[]>, ... }
  let k = 1; // current zoom scale
  let lastFocus = undefined;
  let buildToken = 0;
  let lastPointer = 'mouse';
  let rafPending = false;

  const g = h('g');
  const tiles = createTileLayer({ onStatus: (ok) => el.classList.toggle('tiles-failed', !ok) });
  const svg = h('svg', { class: 'geo-map', role: 'img', 'aria-label': o.label ?? 'Map', viewBox: `0 0 ${W} ${heightFor(o)}` }, g);
  const loading = h('div', { class: 'map-loading' }, h('span', { class: 'muted' }, 'Loading map… 🗺️'));
  const hint = h('div', { class: 'map-hint', 'aria-live': 'polite' });
  const resetPill = h('button', { type: 'button', class: 'map-reset-pill', 'aria-label': 'Reset zoom to full map', onclick: () => resetZoom() }, '⟲ Reset zoom');
  const tools = h(
    'div',
    { class: 'map-tools' },
    h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => zoomBy(1.6) }, '+'),
    h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => zoomBy(1 / 1.6) }, '−'),
    h('button', { type: 'button', 'aria-label': 'Reset zoom', onclick: () => resetZoom() }, '⟲'),
  );
  const styleBtn = h('button', { type: 'button', class: 'style-btn', onclick: () => store.updateSettings({ mapStyle: satellite() ? 'color' : 'satellite' }) });
  tools.prepend(styleBtn);
  const attribution = h('div', { class: 'map-attrib' }, TILE_ATTRIBUTION);
  const el = h('div', { class: 'geo-map-wrap' }, svg, loading, hint, resetPill, tools, attribution);
  const satellite = () => (store.state.settings.mapStyle ?? 'satellite') === 'satellite';
  let lastT = zoomIdentity;
  function syncStyle() {
    const sat = satellite();
    el.classList.toggle('sat', sat);
    styleBtn.textContent = sat ? '🎨' : '🛰️';
    styleBtn.setAttribute('aria-label', sat ? 'Switch to colourful map' : 'Switch to satellite map');
    styleBtn.title = styleBtn.getAttribute('aria-label');
    renderTiles();
  }
  const unsubStore = store.subscribe(syncStyle);
  function viewInfo() {
    const r = svg.getBoundingClientRect();
    const H = built?.H ?? heightFor(o);
    if (!r.width || !r.height) return null;
    const sc = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * sc) / 2;
    const oy = (r.height - H * sc) / 2;
    return { sc, view: [-ox / sc, -oy / sc, (r.width - ox) / sc, (r.height - oy) / sc] };
  }
  function renderTiles() {
    if (!built || !satellite()) return;
    const v = viewInfo();
    if (v) tiles.render(lastT, v.view, v.sc);
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => renderTiles()) : null;
  ro?.observe(svg);

  const z = d3zoom()
    .scaleExtent([1, 24])
    .clickDistance(8)
    .wheelDelta((event) => {
      // Gently clamp wheel/trackpad pinch deltas so iPad Magic Keyboard never rockets to max zoom
      const raw = -event.deltaY * (event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002) * (event.ctrlKey ? 2.5 : 1);
      return Math.max(-0.35, Math.min(0.35, raw));
    })
    .on('zoom', (e) => {
      g.setAttribute('transform', e.transform.toString());
      k = e.transform.k;
      lastT = e.transform;
      resetPill.classList.toggle('visible', k > 1.05);
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          rescale();
          renderTiles();
        });
      }
    });
  select(svg).call(z).on('dblclick.zoom', null);
  const preventDbl = (e) => e.preventDefault();
  svg.addEventListener('dblclick', preventDbl);
  const onEsc = (e) => {
    if (e.key === 'Escape' && k > 1.05) resetZoom();
  };
  window.addEventListener('keydown', onEsc);

  function zoomBy(f) {
    select(svg).transition().duration(250).call(z.scaleBy, f);
  }
  function resetZoom() {
    select(svg).transition().duration(250).call(z.transform, zoomIdentity);
  }

  // ---- tap handling (event delegation) ----
  svg.addEventListener('pointerdown', (e) => {
    lastPointer = e.pointerType || 'mouse';
  });
  svg.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-id]');
    if (!t || !o.onPick) return;
    const id = t.getAttribute('data-id');
    if (!isClickable(id)) return;
    // Phones: a tap on something tiny zooms in first, so the next tap hits the right place.
    if (lastPointer === 'touch' && k < 6) {
      const r = t.getBoundingClientRect();
      if (Math.max(r.width, r.height) < MIN_TAP_PX) {
        const pt = svgPoint(e);
        select(svg).transition().duration(300).call(z.scaleTo, Math.min(24, k * 3), pt);
        flashHint('Zoomed in 🔍 Tap again to choose');
        return;
      }
    }
    o.onPick(id);
  });

  function svgPoint(e) {
    const r = svg.getBoundingClientRect();
    const H = built?.H ?? heightFor(o);
    // account for preserveAspectRatio letterboxing
    const scale = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2;
    const oy = (r.height - H * scale) / 2;
    return [(e.clientX - r.left - ox) / scale, (e.clientY - r.top - oy) / scale];
  }

  let hintTimer = 0;
  function flashHint(text) {
    hint.textContent = text;
    hint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove('show'), 1600);
  }

  const isClickable = (id) => !!o.onPick && (built?.overlays ? built.overlays.items.has(id) : !o.clickable || o.clickable.has(id));

  // ---- building ----
  async function build() {
    const token = ++buildToken;
    const key = structuralKey(o);
    loading.hidden = false;
    let features;
    let rivers = null;
    try {
      features = await loadGeo(o.map);
      if (o.riverId) rivers = await loadGeo('rivers');
    } catch {
      if (token === buildToken) loading.replaceChildren(h('span', { class: 'muted' }, 'Could not load the map. Check your connection and try again.'));
      return;
    }
    if (token !== buildToken) return;
    const river = o.riverId ? rivers?.find((r) => r.id === o.riverId) : undefined;
    const { proj, rot, H } = makeProjection(o, features, river);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    tiles.setProjection(proj, rot);
    const path = geoPath(proj);
    const units = new Map();
    const addUnit = (id, node) => {
      const list = units.get(id);
      if (list) list.push(node);
      else units.set(id, [node]);
    };
    const frag = document.createDocumentFragment();
    frag.append(tiles.el);
    if (o.map === 'world') frag.append(h('path', { class: 'graticule', d: path(geoGraticule10()) }));

    const smallIds = new Set();
    for (const f of features) {
      const d = path(f);
      if (!d) continue;
      if (o.map === 'world' && geoArea(f) < 0.00012) smallIds.add(f.id);
      if (f.id === 'x-010') continue; // Antarctica: stretched to infinity in Mercator, the imagery shows it
      const p = h('path', { d, 'data-id': f.id });
      p.__colorIdx = f.colorIdx;
      addUnit(f.id, p);
      frag.append(p);
    }

    if (rivers && o.riverId) {
      for (const r of rivers) {
        const d = path(r);
        if (d) frag.append(h('path', { d, class: `river ${r.id === o.riverId ? 'hl' : ''}` }));
      }
    }

    // Tiny states / union territories / islands on country maps get rings
    const ringEls = [];
    const isleEls = [];
    if (o.map !== 'world') {
      for (const f of features) {
        const isles = ISLANDS[f.id];
        if (isles) {
          for (const ll of isles) {
            const xy = proj(ll);
            if (!xy) continue;
            const dot = h('circle', { cx: xy[0], cy: xy[1], class: 'isle-dot' });
            dot.__colorIdx = f.colorIdx;
            addUnit(f.id, dot);
            isleEls.push(dot);
            ringEls.push(makeRing(f.id, xy, true));
          }
          continue;
        }
        if (path.area(f) >= RING_MAX_AREA) continue;
        let piece = f;
        if (f.geometry.type === 'MultiPolygon') {
          const polys = f.geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c }));
          piece = polys.reduce((a, b) => (path.area(b) > path.area(a) ? b : a));
        }
        const pin = RING_PIN[f.id];
        const xy = pin ? proj(pin) ?? [NaN, NaN] : path.centroid(piece);
        if (isFinite(xy[0]) && isFinite(xy[1])) ringEls.push(makeRing(f.id, xy, false));
      }
    }
    function makeRing(id, xy, isle) {
      const c = h('circle', { cx: xy[0], cy: xy[1], 'data-id': id, class: 'ring' }, h('title', null, isle ? 'Island: tap inside the circle' : 'Small region: tap inside the circle'));
      c.__isle = isle;
      addUnit(id, c);
      return c;
    }
    frag.append(...isleEls, ...ringEls);

    // Microstates and tiny islands get a clickable dot (world map without overlays only)
    const dotEls = [];
    if (o.map === 'world' && !o.overlays?.length) {
      const shapeIds = new Set(features.map((f) => f.id));
      for (const c of COUNTRY_BY_ID.values()) {
        if (!smallIds.has(c.id) && shapeIds.has(c.id)) continue;
        const xy = proj([c.latlng[1], c.latlng[0]]);
        if (!xy || xy[0] < -20 || xy[0] > W + 20 || xy[1] < -20 || xy[1] > H + 20) continue;
        const f = features.find((x) => x.id === c.id);
        const dot = h('circle', { cx: xy[0], cy: xy[1], 'data-id': c.id, class: 'micro' });
        dot.__colorIdx = f?.colorIdx;
        dot.__country = c.id;
        addUnit(c.id, dot);
        dotEls.push(dot);
      }
    }
    frag.append(...dotEls);
    const overlays = o.overlays?.length ? buildOverlayLayer(o.overlays, o.overlayKind ?? 'city', proj, path) : null;
    if (overlays) frag.append(overlays.layer);
    const labelLayer = h('g', { class: 'labels' });
    const beaconLayer = h('g', { class: 'beacon-layer' });
    frag.append(labelLayer, beaconLayer);

    g.replaceChildren(frag);
    built = { key, H, proj, path, features, units, ringEls, isleEls, dotEls, overlays, labelLayer, beaconLayer };
    loading.hidden = true;
    lastFocus = Symbol('rebuild');
    applyClasses();
    drawLabels();
    applyFocus(true);
    rescale();
    syncStyle();
  }

  function centerOf(id) {
    if (!built) return null;
    const { features, path, proj } = built;
    const ov = o.overlays?.find((x) => x.id === id);
    if (ov) return proj(ov.coords);
    if (RING_PIN[id]) return proj(RING_PIN[id]);
    const f = features.find((x) => x.id === id);
    if (f) {
      let piece = f;
      if (f.geometry?.type === 'MultiPolygon') {
        const polys = f.geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c }));
        piece = polys.reduce((a, b) => (path.area(b) > path.area(a) ? b : a));
      }
      const xy = path.centroid(piece);
      if (xy && isFinite(xy[0]) && isFinite(xy[1])) return xy;
    }
    const c = COUNTRY_BY_ID.get(id);
    return c ? proj([c.latlng[1], c.latlng[0]]) : null;
  }

  function drawBeacon() {
    if (!built) return;
    const { beaconLayer } = built;
    beaconLayer.replaceChildren();
    const marks = o.marks ?? {};
    const revealIds = Object.entries(marks).filter(([, m]) => m === 'reveal').map(([id]) => id);
    if (!revealIds.length) return;
    const s = Math.sqrt(k);
    for (const id of revealIds) {
      const xy = centerOf(id);
      if (!xy) continue;
      const scaled = h('g', { class: 'beacon-scale', transform: `scale(${1 / s})` },
        h('circle', { cx: 0, cy: 0, r: 16, class: 'beacon-wave' }),
        h('circle', { cx: 0, cy: 0, r: 16, class: 'beacon-wave b2' }),
        h('circle', { cx: 0, cy: 0, r: 5.5, class: 'beacon-core' }),
        o.revealLabel ? h('text', { x: 0, y: -15, 'text-anchor': 'middle', class: 'beacon-label' }, o.revealLabel) : null);
      beaconLayer.append(h('g', { class: 'beacon', transform: `translate(${xy[0]},${xy[1]})` }, scaled));
    }
  }

  function applyClasses() {
    if (!built) return;
    const useColors = o.colorful ?? !o.fills;
    const marks = o.marks ?? {};
    const hasOverlays = !!built.overlays;
    svg.classList.toggle('clickable', !!o.onPick);
    svg.classList.toggle('quiz-neutral', o.colorful === false && !o.fills);
    svg.setAttribute('aria-label', o.label ?? 'Map');
    for (const [id, nodes] of built.units) {
      const inPlay = !hasOverlays && (!o.clickable || o.clickable.has(id));
      const m = hasOverlays ? undefined : marks[id];
      for (const n of nodes) {
        const ci = useColors && inPlay && n.__colorIdx !== undefined ? `c${n.__colorIdx}` : '';
        let cls;
        if (n.tagName === 'path') cls = ['land', inPlay ? 'unit' : 'context', ci];
        else if (n.__isle !== undefined) cls = ['ring', isClickable(id) ? '' : 'static'];
        else if (n.__country) cls = ['micro', inPlay ? '' : 'context', ci];
        else cls = ['isle-dot', ci];
        n.setAttribute('class', [...cls, m ?? ''].filter(Boolean).join(' '));
        const fill = o.fills?.[id];
        if (fill && !m && (n.tagName === 'path' || n.__country)) n.style.fill = fill;
        else n.style.removeProperty('fill');
      }
    }
    if (built.overlays) built.overlays.applyMarks(marks);
    drawBeacon();
  }

  function drawLabels() {
    if (!built) return;
    const { labelLayer, proj } = built;
    labelLayer.replaceChildren();
    for (const l of o.labels ?? []) {
      const c = COUNTRY_BY_ID.get(l.id);
      const xy = c && proj([c.latlng[1], c.latlng[0]]);
      if (!xy) continue;
      labelLayer.append(h('text', { x: xy[0], y: xy[1], class: `map-text ${l.tone ?? 'plain'}`, 'text-anchor': 'middle', dy: '0.35em' }, l.text));
    }
    rescale();
  }

  function rescale() {
    if (!built) return;
    const s = Math.sqrt(k);
    for (const r of built.ringEls) {
      r.setAttribute('r', (r.__isle ? 7 : 11) / s);
      r.setAttribute('stroke-width', 2.2 / s);
    }
    for (const d of built.isleEls) d.setAttribute('r', 2 / s);
    for (const d of built.dotEls) d.setAttribute('r', 5.5 / s);
    built.overlays?.rescale(s);
    for (const t of built.labelLayer.children) t.style.fontSize = `${15 / s}px`;
    for (const b of built.beaconLayer.querySelectorAll('.beacon-scale')) b.setAttribute('transform', `scale(${1 / s})`);
  }

  function applyFocus(force = false) {
    if (!built) return;
    if (!force && lastFocus === o.focusId) return;
    lastFocus = o.focusId;
    const { features, path, proj, H } = built;
    let target = zoomIdentity;
    if (o.focusId) {
      const f = features.find((x) => x.id === o.focusId);
      const c = COUNTRY_BY_ID.get(o.focusId);
      let bounds = f ? path.bounds(f) : null;
      if ((!bounds || !isFinite(bounds[0][0])) && c) {
        const xy = proj([c.latlng[1], c.latlng[0]]);
        if (xy) bounds = [[xy[0] - 4, xy[1] - 4], [xy[0] + 4, xy[1] + 4]];
      }
      if (bounds) {
        const bw = Math.max(bounds[1][0] - bounds[0][0], 1);
        const bh = Math.max(bounds[1][1] - bounds[0][1], 1);
        if (bw < 60 && bh < 60) {
          const kk = Math.max(1, Math.min(4, Math.min((W * 0.12) / bw, (H * 0.12) / bh)));
          const cx = (bounds[0][0] + bounds[1][0]) / 2;
          const cy = (bounds[0][1] + bounds[1][1]) / 2;
          target = zoomIdentity.translate(W / 2 - kk * cx, H / 2 - kk * cy).scale(kk);
        }
      }
    }
    z.translateExtent([[-W * 0.25, -H * 0.25], [W * 1.25, H * 1.25]]);
    lastT = target;
    select(svg).call(z.transform, target);
  }

  build();

  return {
    el,
    /** @param {Partial<GeoMapOptions>} patch */
    update(patch) {
      const prevKey = structuralKey(o);
      const prevLabels = o.labels;
      o = { ...o, ...patch };
      if (structuralKey(o) !== prevKey || !built) {
        build();
        return;
      }
      applyClasses();
      if (o.labels !== prevLabels) drawLabels();
      applyFocus();
    },
    resetZoom,
    destroy() {
      buildToken++;
      clearTimeout(hintTimer);
      svg.removeEventListener('dblclick', preventDbl);
      window.removeEventListener('keydown', onEsc);
      select(svg).on('.zoom', null);
      unsubStore();
      ro?.disconnect();
      el.remove();
    },
  };
}
