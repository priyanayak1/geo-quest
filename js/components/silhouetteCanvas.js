import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { h } from '../lib/dom.js';

/**
 * Trim distant overseas territories so the main landmass silhouette is recognizable
 * (e.g. Metropolitan France, contiguous/50-state US, European Netherlands).
 */
function trimDistantOutliers(feature, anchorLatLng) {
  if (!feature || feature.geometry?.type !== 'MultiPolygon') return feature;
  const polys = feature.geometry.coordinates;
  if (polys.length <= 1) return feature;

  const [anchorLat, anchorLng] = anchorLatLng || [0, 0];
  const near = [];
  for (const poly of polys) {
    const ring = poly[0];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    if (Math.hypot(cx - anchorLng, cy - anchorLat) < 22) near.push(poly);
  }
  if (!near.length) return feature;
  return { ...feature, geometry: { type: 'MultiPolygon', coordinates: near } };
}

/** Build an isolated country outline SVG element inside a 400x280 viewBox. */
export function createSilhouetteSvg(feature, country) {
  if (!feature) {
    return h('div', { class: 'muted', style: { padding: '24px', textAlign: 'center' } }, 'Shape preview unavailable');
  }
  const trimmed = trimDistantOutliers(feature, country?.latlng);
  const w = 400;
  const H = 280;
  const centerLng = country?.latlng ? country.latlng[1] : 0;
  const projection = geoNaturalEarth1()
    .rotate([-centerLng, 0])
    .fitExtent([[32, 24], [w - 32, H - 24]], trimmed);
  const dAttr = geoPath(projection)(trimmed) || '';

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
  svg.setAttribute('class', 'silhouette-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Country silhouette');

  const mk = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  };
  svg.append(
    mk('line', { x1: 0, y1: H / 2, x2: w, y2: H / 2, class: 'silhouette-grid' }),
    mk('line', { x1: w / 2, y1: 0, x2: w / 2, y2: H, class: 'silhouette-grid' }),
    mk('path', { d: dAttr, class: 'silhouette-shape' }),
  );
  return svg;
}
