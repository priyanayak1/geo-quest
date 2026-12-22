import { useEffect, useRef } from 'react';
import { geoOrthographic, geoPath, geoGraticule10, geoInterpolate, geoArea, type GeoPermissibleObjects } from 'd3-geo';
import { useGeo } from '../lib/geo';
import { COUNTRY_BY_ID } from '../data/countries';
import { useProgress } from '../store/progressStore';

interface Props {
  size?: number;
  focusId?: string;
  autoRotate?: boolean;
  interactive?: boolean;
  className?: string;
}

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Canvas orthographic globe: spins, can be dragged, and flies to a focused country. */
export default function Globe({ size = 420, focusId, autoRotate = false, interactive = true, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const world = useGeo('world');
  const theme = useProgress((s) => s.settings.theme);
  const rot = useRef<[number, number]>([-10, -20]);
  const tween = useRef<{ from: [number, number]; to: [number, number]; t0: number } | null>(null);
  const dragging = useRef(false);
  const lastInteract = useRef(0);

  // Fly to focus country
  useEffect(() => {
    if (!focusId) return;
    const c = COUNTRY_BY_ID.get(focusId);
    if (!c) return;
    const [lat, lng] = c.latlng;
    tween.current = { from: [...rot.current], to: [-lng, Math.max(-60, Math.min(60, -lat))], t0: performance.now() };
  }, [focusId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !world) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    const proj = geoOrthographic().scale(size / 2 - 6).translate([size / 2, size / 2]).clipAngle(90);
    const path = geoPath(proj, ctx);
    const grat = geoGraticule10();
    const sphere: GeoPermissibleObjects = { type: 'Sphere' };
    const palette = Array.from({ length: 6 }, (_, i) => cssVar(`--map-${i}`) || (theme === 'dark' ? 'hsl(150 30% 52%)' : 'hsl(140 45% 72%)'));
    const colors = {
      sea1: cssVar('--ocean'), sea2: cssVar('--ocean-deep'), land: palette[1],
      stroke: 'rgba(255,255,255,0.75)', hl: cssVar('--sun'), ink: cssVar('--ink'),
    };
    const focusFeature = focusId ? world.find((f) => f.id === focusId) : undefined;
    const focusSmall = focusFeature ? geoArea(focusFeature) < 0.0006 : !!focusId;
    let raf = 0;

    const draw = (now: number) => {
      const tw = tween.current;
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / 1100);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        const interp = geoInterpolate([-tw.from[0], -tw.from[1]], [-tw.to[0], -tw.to[1]]);
        const [x, y] = interp(e);
        rot.current = [-x, -y];
        if (k >= 1) tween.current = null;
      } else if (autoRotate && !dragging.current && now - lastInteract.current > 2500) {
        rot.current = [rot.current[0] + 0.12, rot.current[1]];
      }
      proj.rotate([rot.current[0], rot.current[1], 0]);
      ctx.clearRect(0, 0, size, size);

      // ocean
      const g = ctx.createRadialGradient(size * 0.38, size * 0.32, size * 0.05, size / 2, size / 2, size / 2);
      g.addColorStop(0, colors.sea1);
      g.addColorStop(1, colors.sea2);
      ctx.beginPath(); path(sphere); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.7; ctx.stroke();

      // land (batched by palette colour for speed)
      for (let ci = 0; ci < palette.length; ci++) {
        ctx.beginPath();
        for (const f of world) {
          if (f.id !== focusId && (f.colorIdx ?? 1) === ci) path(f);
        }
        ctx.fillStyle = palette[ci];
        ctx.fill();
      }
      ctx.beginPath();
      for (const f of world) if (f.id !== focusId) path(f);
      ctx.strokeStyle = colors.stroke; ctx.lineWidth = 0.5; ctx.stroke();

      if (focusFeature) {
        ctx.beginPath(); path(focusFeature);
        ctx.fillStyle = colors.hl; ctx.fill();
        ctx.strokeStyle = colors.ink; ctx.lineWidth = 1; ctx.stroke();
      }
      if (focusId && focusSmall) {
        const c = COUNTRY_BY_ID.get(focusId);
        const p = c && proj([c.latlng[1], c.latlng[0]]);
        if (p) {
          const pulse = 10 + 4 * Math.sin(now / 250);
          ctx.beginPath(); ctx.arc(p[0], p[1], pulse, 0, Math.PI * 2);
          ctx.strokeStyle = colors.hl; ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fillStyle = colors.hl; ctx.fill();
        }
      }

      // shine
      const s = ctx.createRadialGradient(size * 0.32, size * 0.28, 0, size * 0.32, size * 0.28, size * 0.6);
      s.addColorStop(0, 'rgba(255,255,255,0.28)');
      s.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath(); path(sphere); ctx.fillStyle = s; ctx.fill();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, size, focusId, autoRotate, theme]);

  // drag to rotate
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !interactive) return;
    let start: { x: number; y: number; r: [number, number] } | null = null;
    const down = (e: PointerEvent) => {
      start = { x: e.clientX, y: e.clientY, r: [...rot.current] };
      dragging.current = true;
      tween.current = null;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!start) return;
      const k = 180 / size;
      rot.current = [start.r[0] + (e.clientX - start.x) * k, Math.max(-80, Math.min(80, start.r[1] - (e.clientY - start.y) * k))];
    };
    const up = () => {
      start = null;
      dragging.current = false;
      lastInteract.current = performance.now();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [interactive, size]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size, maxWidth: '100%', cursor: interactive ? 'grab' : 'default', touchAction: 'none', filter: 'drop-shadow(0 24px 40px hsl(205 70% 30% / 0.3))' }}
      aria-label="Interactive globe"
      role="img"
    />
  );
}
