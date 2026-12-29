import { geoOrthographic, geoPath, geoGraticule10, geoInterpolate, geoArea } from 'd3-geo';
import { loadGeo } from '../lib/geo.js';
import { h } from '../lib/dom.js';
import { COUNTRY_BY_ID } from '../data/countries.js';
import { store } from '../store/progress.js';

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Canvas orthographic globe: spins, can be dragged, and flies to a focused country.
 * The canvas is always square and sized by CSS (`.globe` + its container), so it never
 * stretches into an oval on phones.
 *
 * @param {{ focusId?: string, autoRotate?: boolean, interactive?: boolean, className?: string, maxSize?: number }} opts
 */
export function createGlobe({ focusId, autoRotate = false, interactive = true, className = '', maxSize = 460 } = {}) {
  const canvas = h('canvas', { class: `globe ${className}`, role: 'img', 'aria-label': 'Interactive globe', style: { maxWidth: `${maxSize}px` } });
  let world = null;
  let rot = [-10, -20];
  let tween = null;
  let dragging = false;
  let lastInteract = 0;
  let raf = 0;
  let size = 0;
  let visible = true;
  let palette = [];
  let colors = {};
  let focus = focusId;
  let destroyed = false;

  const readColors = () => {
    const dark = store.state.settings.theme === 'dark';
    palette = Array.from({ length: 6 }, (_, i) => cssVar(`--map-${i}`) || (dark ? 'hsl(150 30% 52%)' : 'hsl(140 45% 72%)'));
    colors = { sea1: cssVar('--ocean'), sea2: cssVar('--ocean-deep'), stroke: 'rgba(255,255,255,0.75)', hl: cssVar('--sun'), ink: cssVar('--ink') };
  };

  const flyTo = (id) => {
    const c = id && COUNTRY_BY_ID.get(id);
    if (!c) return;
    const [lat, lng] = c.latlng;
    tween = { from: [...rot], to: [-lng, Math.max(-60, Math.min(60, -lat))], t0: performance.now() };
  };

  const sphere = { type: 'Sphere' };
  const grat = geoGraticule10();

  function draw(now) {
    raf = 0;
    if (destroyed || !world || !size || !visible) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const proj = geoOrthographic().scale(size / 2 - 6).translate([size / 2, size / 2]).clipAngle(90);
    const path = geoPath(proj, ctx);

    if (tween) {
      const t = Math.min(1, (now - tween.t0) / 1100);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const [x, y] = geoInterpolate([-tween.from[0], -tween.from[1]], [-tween.to[0], -tween.to[1]])(e);
      rot = [-x, -y];
      if (t >= 1) tween = null;
    } else if (autoRotate && !dragging && now - lastInteract > 2500) {
      rot = [rot[0] + 0.12, rot[1]];
    }
    proj.rotate([rot[0], rot[1], 0]);
    ctx.clearRect(0, 0, size, size);

    const g = ctx.createRadialGradient(size * 0.38, size * 0.32, size * 0.05, size / 2, size / 2, size / 2);
    g.addColorStop(0, colors.sea1);
    g.addColorStop(1, colors.sea2);
    ctx.beginPath(); path(sphere); ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.7; ctx.stroke();

    for (let ci = 0; ci < palette.length; ci++) {
      ctx.beginPath();
      for (const f of world) if (f.id !== focus && (f.colorIdx ?? 1) === ci) path(f);
      ctx.fillStyle = palette[ci];
      ctx.fill();
    }
    ctx.beginPath();
    for (const f of world) if (f.id !== focus) path(f);
    ctx.strokeStyle = colors.stroke; ctx.lineWidth = 0.5; ctx.stroke();

    const focusFeature = focus ? world.find((f) => f.id === focus) : undefined;
    if (focusFeature) {
      ctx.beginPath(); path(focusFeature);
      ctx.fillStyle = colors.hl; ctx.fill();
      ctx.strokeStyle = colors.ink; ctx.lineWidth = 1; ctx.stroke();
    }
    const focusSmall = focusFeature ? geoArea(focusFeature) < 0.0006 : !!focus;
    if (focus && focusSmall) {
      const c = COUNTRY_BY_ID.get(focus);
      const p = c && proj([c.latlng[1], c.latlng[0]]);
      if (p) {
        const pulse = 10 + 4 * Math.sin(now / 250);
        ctx.beginPath(); ctx.arc(p[0], p[1], pulse, 0, Math.PI * 2);
        ctx.strokeStyle = colors.hl; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fillStyle = colors.hl; ctx.fill();
      }
    }

    const s = ctx.createRadialGradient(size * 0.32, size * 0.28, 0, size * 0.32, size * 0.28, size * 0.6);
    s.addColorStop(0, 'rgba(255,255,255,0.28)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath(); path(sphere); ctx.fillStyle = s; ctx.fill();
    loop();
  }

  const loop = () => {
    if (!raf && !destroyed) raf = requestAnimationFrame(draw);
  };

  // Keep the backing store in sync with the CSS size (square).
  const ro = new ResizeObserver(() => {
    const w = Math.round(canvas.clientWidth);
    if (!w || w === size) return;
    size = w;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    loop();
  });
  ro.observe(canvas);

  // Pause when scrolled off-screen (saves battery on phones).
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) loop();
  });
  io.observe(canvas);

  const unsub = store.subscribe(() => readColors());

  if (interactive) {
    let start = null;
    canvas.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, r: [...rot] };
      dragging = true;
      tween = null;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!start) return;
      const kk = 180 / (size || 300);
      rot = [start.r[0] + (e.clientX - start.x) * kk, Math.max(-80, Math.min(80, start.r[1] - (e.clientY - start.y) * kk))];
    });
    const up = () => {
      start = null;
      dragging = false;
      lastInteract = performance.now();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  } else {
    canvas.style.touchAction = 'auto';
  }

  readColors();
  loadGeo('world').then((f) => {
    world = f;
    flyTo(focus);
    loop();
  });

  return {
    el: canvas,
    setFocus(id) {
      if (id === focus) return;
      focus = id;
      flyTo(id);
      loop();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      unsub();
      canvas.remove();
    },
  };
}
