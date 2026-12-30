import { h } from '../lib/dom.js';

/**
 * Builds interactive SVG overlays (city pins, landmark stars, water rings, mountain ridges, desert halos)
 * on top of GeoQuest's Web Mercator SVG map. Each overlay element carries `data-id` so geoMap's
 * existing click delegation & zoom/pan work out of the box.
 *
 * @param {Array<{ id: string, name: string, coords: [number, number], line?: [number, number][], radius?: number }>} overlays
 * @param {'city'|'landmark'|'water'|'mountain'|'desert'} kind
 * @param {(ll: [number, number]) => [number, number] | null} proj
 * @param {import('d3-geo').GeoPath} path
 */
export function buildOverlayLayer(overlays, kind, proj, path) {
  const layer = h('g', { class: `overlays ov-kind-${kind}` });
  const items = new Map();
  const scalable = [];

  for (const item of overlays) {
    const xy = proj(item.coords);
    if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) continue;
    const [cx, cy] = xy;
    const grp = h('g', { 'data-id': item.id, class: `overlay ov-${kind}` });

    if (kind === 'mountain' && item.line?.length) {
      const d = path({ type: 'LineString', coordinates: item.line });
      if (d) {
        const hitLine = h('path', { d, class: 'ov-line-hit' });
        const ridge = h('path', { d, class: 'ov-ridge' });
        grp.append(hitLine, ridge);
        scalable.push({ type: 'ridge', hitLine, ridge });
      }
      const peak = h('path', { class: 'ov-peak', d: peakPath(cx, cy, 8) });
      const hit = h('circle', { cx, cy, r: 16, class: 'ov-hit' });
      grp.append(peak, hit);
      scalable.push({ type: 'peak', peak, hit, cx, cy });
    } else if (kind === 'desert') {
      const baseR = Math.max(10, (item.radius ?? 14) * 1.15);
      const halo = h('circle', { cx, cy, r: baseR, class: 'ov-halo' });
      const dot = h('circle', { cx, cy, r: 5.5, class: 'ov-pin' });
      const hit = h('circle', { cx, cy, r: Math.max(16, baseR), class: 'ov-hit' });
      grp.append(halo, dot, hit);
      scalable.push({ type: 'desert', dot, halo, hit, baseR });
    } else if (kind === 'landmark') {
      const pulse = h('circle', { cx, cy, r: 12, class: 'ov-pulse' });
      const pin = h('path', { class: 'ov-star', d: diamondPath(cx, cy, 8.5) });
      const hit = h('circle', { cx, cy, r: 16, class: 'ov-hit' });
      grp.append(pulse, pin, hit);
      scalable.push({ type: 'landmark', pin, pulse, hit, cx, cy });
    } else if (kind === 'water') {
      const pulse = h('circle', { cx, cy, r: 13, class: 'ov-pulse' });
      const ring = h('circle', { cx, cy, r: 9.5, class: 'ov-water-ring' });
      const pin = h('circle', { cx, cy, r: 4.5, class: 'ov-pin' });
      const hit = h('circle', { cx, cy, r: 18, class: 'ov-hit' });
      grp.append(pulse, ring, pin, hit);
      scalable.push({ type: 'water', ring, pin, pulse, hit });
    } else {
      // city pin
      const pulse = h('circle', { cx, cy, r: 12, class: 'ov-pulse' });
      const pin = h('circle', { cx, cy, r: 6.5, class: 'ov-pin' });
      const core = h('circle', { cx, cy, r: 2.3, class: 'ov-core' });
      const hit = h('circle', { cx, cy, r: 16, class: 'ov-hit' });
      grp.append(pulse, pin, core, hit);
      scalable.push({ type: 'city', pin, core, pulse, hit });
    }

    items.set(item.id, grp);
    layer.append(grp);
  }

  function applyMarks(marks = {}) {
    for (const [id, grp] of items) {
      const m = marks[id] ?? '';
      grp.setAttribute('class', ['overlay', `ov-${kind}`, m].filter(Boolean).join(' '));
    }
  }

  function rescale(s) {
    for (const entry of scalable) {
      if (entry.type === 'city') {
        entry.pin.setAttribute('r', 6.5 / s);
        entry.pin.setAttribute('stroke-width', 2 / s);
        entry.core.setAttribute('r', 2.3 / s);
        entry.pulse.setAttribute('r', 12 / s);
        entry.hit.setAttribute('r', 16 / s);
      } else if (entry.type === 'landmark') {
        entry.pin.setAttribute('d', diamondPath(entry.cx, entry.cy, 8.5 / s));
        entry.pin.setAttribute('stroke-width', 1.8 / s);
        entry.pulse.setAttribute('r', 13 / s);
        entry.hit.setAttribute('r', 16 / s);
      } else if (entry.type === 'water') {
        entry.ring.setAttribute('r', 9.5 / s);
        entry.ring.setAttribute('stroke-width', 2 / s);
        entry.pin.setAttribute('r', 4.5 / s);
        entry.pulse.setAttribute('r', 14 / s);
        entry.hit.setAttribute('r', 18 / s);
      } else if (entry.type === 'desert') {
        entry.dot.setAttribute('r', 5.5 / s);
        entry.dot.setAttribute('stroke-width', 1.8 / s);
        entry.halo.setAttribute('stroke-width', 1.8 / s);
        entry.hit.setAttribute('r', Math.max(16 / s, entry.baseR));
      } else if (entry.type === 'ridge') {
        entry.ridge.setAttribute('stroke-width', 4.2 / s);
        entry.hitLine.setAttribute('stroke-width', 18 / s);
      } else if (entry.type === 'peak') {
        entry.peak.setAttribute('d', peakPath(entry.cx, entry.cy, 8 / s));
        entry.peak.setAttribute('stroke-width', 1.6 / s);
        entry.hit.setAttribute('r', 16 / s);
      }
    }
  }

  return { layer, items, applyMarks, rescale };
}

function diamondPath(cx, cy, r) {
  return `M${cx},${cy - r} L${cx + r * 0.82},${cy} L${cx},${cy + r} L${cx - r * 0.82},${cy} Z`;
}

function peakPath(cx, cy, r) {
  return `M${cx},${cy - r} L${cx + r * 0.95},${cy + r * 0.72} L${cx - r * 0.95},${cy + r * 0.72} Z`;
}
