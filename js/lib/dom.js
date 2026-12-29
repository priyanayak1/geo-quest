/**
 * Tiny DOM helpers. `h()` builds elements without innerHTML, so text the player
 * types can never inject markup.
 *
 *   h('button', { class: 'btn ocean', onclick: go }, 'Start 🚀')
 *   h('div', { style: { '--p': 40 } }, h('span', null, 'Hi'))
 *
 * Props: `class`, `style` (string or object, CSS vars allowed), `on*` functions,
 * `dataset` object, boolean attributes (true → present, false/null → absent),
 * anything else is set as an attribute. Children may be nodes, strings, numbers,
 * arrays, or null/false (skipped).
 */
export function h(tag, props, ...children) {
  const el = tag.includes(':') || SVG_TAGS.has(tag)
    ? document.createElementNS('http://www.w3.org/2000/svg', tag.replace(/^svg:/, ''))
    : document.createElement(tag);
  if (props) setProps(el, props);
  append(el, children);
  return el;
}

const SVG_TAGS = new Set(['svg', 'g', 'path', 'circle', 'text', 'defs', 'linearGradient', 'stop', 'ellipse', 'rect', 'line', 'title', 'polyline']);

export function setProps(el, props) {
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class' || k === 'className') {
      el.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
    } else if (k === 'style') {
      if (typeof v === 'string') el.setAttribute('style', v);
      else for (const [sk, sv] of Object.entries(v)) if (sv !== undefined && sv !== null) el.style.setProperty(sk.startsWith('--') ? sk : kebab(sk), String(sv));
    } else if (k === 'dataset') {
      Object.assign(el.dataset, v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === 'value' && 'value' in el) {
      el.value = v;
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
}

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === true) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Replace all children of `el`. */
export function mount(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

/** True on phones/tablets where the primary pointer is a finger (no hover). */
export const isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches;

/** Focus an input only on devices with a physical keyboard (avoids page jumps on phones). */
export function focusIfDesktop(el) {
  if (el && !isTouch()) el.focus({ preventScroll: true });
}

/** Short haptic buzz where supported (Android); silently ignored elsewhere. */
export function buzz(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}

/**
 * Small helper for views: collects cleanup callbacks (event listeners, timers,
 * subscriptions) and runs them all when the view is left.
 */
export function scope() {
  const fns = [];
  return {
    add(fn) {
      fns.push(fn);
      return fn;
    },
    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      fns.push(() => target.removeEventListener(type, fn, opts));
    },
    timeout(fn, ms) {
      const id = setTimeout(fn, ms);
      fns.push(() => clearTimeout(id));
      return id;
    },
    interval(fn, ms) {
      const id = setInterval(fn, ms);
      fns.push(() => clearInterval(id));
      return id;
    },
    dispose() {
      while (fns.length) {
        try {
          fns.pop()();
        } catch (e) {
          console.error(e);
        }
      }
    },
  };
}

export function fmtNum(n) {
  return new Intl.NumberFormat('en-US').format(n);
}
