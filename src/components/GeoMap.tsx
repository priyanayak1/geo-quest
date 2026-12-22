import { useEffect, useMemo, useRef, useState } from 'react';
import {
  geoAlbersUsa, geoConicConformal, geoMercator, geoNaturalEarth1, geoPath, geoGraticule10, geoArea,
  type GeoProjection, type GeoPermissibleObjects,
} from 'd3-geo';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useGeo, type GeoFeature, type GeoName } from '../lib/geo';
import { COUNTRY_BY_ID, type Continent } from '../data/countries';
import type { MapKey } from '../engine/quizBuilder';

export type MarkState = 'hl' | 'ok' | 'miss' | 'reveal' | 'done';

interface Props {
  map: MapKey;
  continent?: Continent | 'World';
  marks?: Record<string, MarkState>;
  fills?: Record<string, string>;
  onPick?: (id: string) => void;
  /** Restrict clickable units (others drawn as context) */
  clickable?: Set<string>;
  riverId?: string;
  focusId?: string;
  label?: string;
  /** Fit the (world) map to these countries */
  fitIds?: string[];
  /** Text labels drawn at country centres */
  labels?: { id: string; text: string; tone?: 'start' | 'end' | 'plain' }[];
  /** Colour each country/state from a 6-colour atlas palette (default: true when `fills` is omitted) */
  colorful?: boolean;
}

const W = 960;
const H = 580;
/** Units smaller than this (projected px²) on country maps get a ring to make them clickable. */
const RING_MAX_AREA = 160;
/** Where to put the ring when the largest piece isn't the best-known one ([lon, lat]). */
const RING_PIN: Record<string, [number, number]> = { 'IN-PY': [79.81, 11.93] };
/** Island territories: every island gets its own small ring (+ a dot, since many are too small for the map data). [lon, lat] */
const ISLANDS: Record<string, [number, number][]> = {
  'IN-LD': [
    [72.64, 10.57], [72.18, 10.86], [73.05, 8.28], [72.73, 11.12], [73.67, 10.81],
    [72.78, 11.22], [73.0, 11.48], [72.71, 11.69], [72.19, 11.6], [73.64, 10.07],
  ],
  'IN-AN': [
    [92.95, 13.2], [92.85, 12.5], [92.7, 11.7], [93.0, 11.97], [92.55, 10.65],
    [92.78, 9.17], [93.55, 8.05], [93.4, 7.95], [93.85, 7.0],
  ],
};

const CONTINENT_BOX: Record<Continent, { box: [number, number, number, number]; rotate?: number }> = {
  Africa: { box: [-20, -36, 53, 38] },
  Asia: { box: [25, -11, 150, 56] },
  Europe: { box: [-25, 34, 45, 71] },
  'North America': { box: [-170, 6, -52, 72] },
  'South America': { box: [-83, -56, -33, 13] },
  Oceania: { box: [110, -48, 195, 8], rotate: -160 },
};

function boxGeo([x0, y0, x1, y1]: [number, number, number, number]): GeoPermissibleObjects {
  return { type: 'MultiPoint', coordinates: [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]] };
}

function makeProjection(map: MapKey, features: GeoFeature[], continent?: Continent | 'World', river?: GeoFeature, fitIds?: string[]): GeoProjection {
  const pad = 14;
  const extent: [[number, number], [number, number]] = [[pad, pad], [W - pad, H - pad]];
  const fc = { type: 'FeatureCollection', features } as GeoPermissibleObjects;
  switch (map) {
    case 'us':
      return geoAlbersUsa().fitExtent(extent, fc) as unknown as GeoProjection;
    case 'ca':
      return geoConicConformal().rotate([96, 0]).parallels([49, 77]).fitExtent(extent, fc);
    case 'mx':
    case 'in':
      return geoMercator().fitExtent(extent, fc);
    default: {
      if (fitIds && fitIds.length) {
        const pts = fitIds.map((id) => COUNTRY_BY_ID.get(id)).filter(Boolean).map((c) => [c!.latlng[1], c!.latlng[0]]);
        const xs = pts.map((p) => p[0]);
        const ys = pts.map((p) => p[1]);
        const spanX = Math.max(...xs) - Math.min(...xs);
        const spanY = Math.max(...ys) - Math.min(...ys);
        const padX = Math.max(8, spanX * 0.35);
        const padY = Math.max(6, spanY * 0.35);
        const box: [number, number, number, number] = [Math.min(...xs) - padX, Math.min(...ys) - padY, Math.max(...xs) + padX, Math.max(...ys) + padY];
        return geoNaturalEarth1().rotate([-(box[0] + box[2]) / 2, 0]).fitExtent(extent, boxGeo(box));
      }
      if (river) return geoNaturalEarth1().fitExtent([[70, 50], [W - 70, H - 50]], river);
      if (continent && continent !== 'World') {
        const cb = CONTINENT_BOX[continent];
        return geoNaturalEarth1().rotate([cb.rotate ?? 0, 0]).fitExtent(extent, boxGeo(cb.box));
      }
      const noAnt = { type: 'FeatureCollection', features: features.filter((f) => f.id !== 'x-010') } as GeoPermissibleObjects;
      return geoNaturalEarth1().fitExtent(extent, noAnt);
    }
  }
}

/** Interactive SVG map with zoom/pan, highlight and click-to-answer. */
export default function GeoMap({ map, continent, marks = {}, fills, onPick, clickable, riverId, focusId, label, fitIds, labels, colorful }: Props) {
  const useColors = colorful ?? !fills;
  const geoName: GeoName = map;
  const features = useGeo(geoName);
  const rivers = useGeo(riverId || map === 'world' ? 'rivers' : null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);

  const river = riverId ? rivers?.find((r) => r.id === riverId) : undefined;
  const waitingForRiver = !!riverId && !river;
  const fitKey = fitIds?.join(',') ?? '';

  const { proj, path } = useMemo(() => {
    if (!features || waitingForRiver) return { proj: null, path: null };
    const p = makeProjection(map, features, continent, river, fitIds);
    return { proj: p, path: geoPath(p) };
  }, [features, map, continent, river, waitingForRiver, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const paths = useMemo(() => {
    if (!features || !path) return [];
    return features
      .map((f) => ({ id: f.id, d: path(f) ?? '', small: map === 'world' && geoArea(f) < 0.00012, colorIdx: f.colorIdx }))
      .filter((p) => p.d);
  }, [features, path, map]);

  const colorById = useMemo(() => {
    const m = new Map<string, number>();
    if (features) for (const f of features) if (f.colorIdx !== undefined) m.set(f.id, f.colorIdx);
    return m;
  }, [features]);

  // Microstates and tiny islands get a clickable dot (world map only)
  const dots = useMemo(() => {
    if (map !== 'world' || !proj || !features) return [];
    const smallIds = new Set(paths.filter((p) => p.small).map((p) => p.id));
    const shapeIds = new Set(features.map((f) => f.id));
    const out: { id: string; x: number; y: number }[] = [];
    for (const c of COUNTRY_BY_ID.values()) {
      if (!smallIds.has(c.id) && shapeIds.has(c.id)) continue;
      if (clickable && !clickable.has(c.id)) continue;
      const xy = proj([c.latlng[1], c.latlng[0]]);
      if (xy && xy[0] >= -20 && xy[0] <= W + 20 && xy[1] >= -20 && xy[1] <= H + 20) out.push({ id: c.id, x: xy[0], y: xy[1] });
    }
    return out;
  }, [map, proj, features, paths, clickable]);

  // Tiny states / union territories on country maps get a clickable ring around them
  const rings = useMemo(() => {
    if (map === 'world' || !features || !path) return [];
    const out: { id: string; x: number; y: number; isle?: boolean }[] = [];
    for (const f of features) {
      if (clickable && !clickable.has(f.id)) continue;
      const isles = ISLANDS[f.id];
      if (isles && proj) {
        for (const ll of isles) {
          const xy = proj(ll);
          if (xy) out.push({ id: f.id, x: xy[0], y: xy[1], isle: true });
        }
        continue;
      }
      if (path.area(f) >= RING_MAX_AREA) continue;
      // Centre on the largest piece (Puducherry, Lakshadweep… are scattered)
      const g = f.geometry as { type: string; coordinates: unknown };
      let piece: GeoPermissibleObjects = f;
      if (g.type === 'MultiPolygon') {
        const polys = (g.coordinates as number[][][][]).map((c) => ({ type: 'Polygon', coordinates: c }) as GeoPermissibleObjects);
        piece = polys.reduce((a, b) => (path.area(b) > path.area(a) ? b : a));
      }
      const pin = RING_PIN[f.id];
      const [x, y] = pin && proj ? proj(pin) ?? [NaN, NaN] : path.centroid(piece);
      if (isFinite(x) && isFinite(y)) out.push({ id: f.id, x, y });
    }
    return out;
  }, [map, features, path, proj, clickable]);

  // zoom behaviour (attach once the map, and so the <svg>, has rendered)
  const ready = !!features && !!path;
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 16])
      .translateExtent([[-W * 0.25, -H * 0.25], [W * 1.25, H * 1.25]])
      .clickDistance(6)
      .on('zoom', (e) => setT(e.transform));
    select(svg).call(z).on('dblclick.zoom', null);
    zoomRef.current = z;
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [ready]);

  // reset / focus zoom when the question changes
  useEffect(() => {
    const svg = svgRef.current;
    const z = zoomRef.current;
    if (!svg || !z || !path || !features) return;
    let target = zoomIdentity;
    if (focusId) {
      const f = features.find((x) => x.id === focusId);
      const c = COUNTRY_BY_ID.get(focusId);
      let bounds: [[number, number], [number, number]] | null = f ? path.bounds(f) : null;
      if ((!bounds || !isFinite(bounds[0][0])) && c && proj) {
        const xy = proj([c.latlng[1], c.latlng[0]]);
        if (xy) bounds = [[xy[0] - 4, xy[1] - 4], [xy[0] + 4, xy[1] + 4]];
      }
      if (bounds) {
        const bw = Math.max(bounds[1][0] - bounds[0][0], 1);
        const bh = Math.max(bounds[1][1] - bounds[0][1], 1);
        if (bw < 60 && bh < 60) {
          const k = Math.max(1, Math.min(8, Math.min((W * 0.12) / bw, (H * 0.12) / bh)));
          const cx = (bounds[0][0] + bounds[1][0]) / 2;
          const cy = (bounds[0][1] + bounds[1][1]) / 2;
          target = zoomIdentity.translate(W / 2 - k * cx, H / 2 - k * cy).scale(k);
        }
      }
    }
    select(svg).call(z.transform, target);
  }, [focusId, path, features, proj, map, continent, riverId]);

  const zoomBy = (k: number) => {
    const svg = svgRef.current;
    if (svg && zoomRef.current) select(svg).call(zoomRef.current.scaleBy, k);
  };
  const reset = () => {
    const svg = svgRef.current;
    if (svg && zoomRef.current) select(svg).call(zoomRef.current.transform, zoomIdentity);
  };

  const grat = useMemo(() => (path && map === 'world' ? path(geoGraticule10()) : null), [path, map]);

  if (!features || !path) {
    return <div className="geo-map" style={{ aspectRatio: `${W} / ${H}`, display: 'grid', placeItems: 'center' }}><span className="muted">Loading map… 🗺️</span></div>;
  }

  const isClickable = (id: string) => !!onPick && (!clickable || clickable.has(id));

  return (
    <div style={{ position: 'relative' }}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`geo-map ${onPick ? 'clickable' : ''}`} role="img" aria-label={label ?? 'Map'}>
        <g transform={t.toString()}>
          {grat && <path className="graticule" d={grat} />}
          {paths.map((p) => {
            const m = marks[p.id];
            const inPlay = !clickable || clickable.has(p.id);
            const c = useColors && inPlay && p.colorIdx !== undefined ? `c${p.colorIdx}` : '';
            const cls = ['land', inPlay ? 'unit' : 'context', c, m ?? ''].filter(Boolean).join(' ');
            return (
              <path
                key={p.id}
                d={p.d}
                className={cls}
                style={fills?.[p.id] && !m ? { fill: fills[p.id] } : undefined}
                onClick={isClickable(p.id) ? () => onPick!(p.id) : undefined}
              />
            );
          })}
          {map === 'world' && rivers && (riverId ? rivers : []).map((r) => {
            const d = path(r);
            return d ? <path key={r.id} d={d} className={`river ${r.id === riverId ? 'hl' : ''}`} /> : null;
          })}
          {rings.filter((r) => r.isle).map((r, i) => {
            const ci = useColors ? colorById.get(r.id) : undefined;
            return (
              <circle
                key={`isle-${r.id}-${i}`}
                cx={r.x}
                cy={r.y}
                r={2 / Math.sqrt(t.k)}
                className={['isle-dot', ci !== undefined ? `c${ci}` : '', marks[r.id] ?? ''].filter(Boolean).join(' ')}
              />
            );
          })}
          {rings.map((r, i) => (
            <circle
              key={`ring-${r.id}-${i}`}
              cx={r.x}
              cy={r.y}
              r={(r.isle ? 7 : 11) / Math.sqrt(t.k)}
              strokeWidth={2.2 / Math.sqrt(t.k)}
              className={`ring ${marks[r.id] ?? ''} ${isClickable(r.id) ? '' : 'static'}`}
              onClick={isClickable(r.id) ? () => onPick!(r.id) : undefined}
            >
              <title>{r.isle ? 'Island: click inside the circle' : 'Small region: click inside the circle'}</title>
            </circle>
          ))}
          {dots.map((d) => {
            const ci = useColors ? colorById.get(d.id) : undefined;
            return (
              <circle
                key={d.id}
                cx={d.x}
                cy={d.y}
                r={5.5 / Math.sqrt(t.k)}
                className={['micro', ci !== undefined ? `c${ci}` : '', marks[d.id] ?? ''].filter(Boolean).join(' ')}
                style={fills?.[d.id] && !marks[d.id] ? { fill: fills[d.id] } : undefined}
                onClick={isClickable(d.id) ? () => onPick!(d.id) : undefined}
              />
            );
          })}
          {proj && labels?.map((l) => {
            const c = COUNTRY_BY_ID.get(l.id);
            const xy = c && proj([c.latlng[1], c.latlng[0]]);
            if (!xy) return null;
            return (
              <text key={l.id} x={xy[0]} y={xy[1]} className={`map-text ${l.tone ?? 'plain'}`} style={{ fontSize: 15 / Math.sqrt(t.k) }} textAnchor="middle" dy="0.35em">
                {l.text}
              </text>
            );
          })}
        </g>
      </svg>
      <div className="map-tools">
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.6)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.6)}>−</button>
        <button type="button" aria-label="Reset zoom" onClick={reset}>⟲</button>
      </div>
    </div>
  );
}
