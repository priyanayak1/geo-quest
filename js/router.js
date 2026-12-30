/**
 * Hash router. Views live in js/views/*.js and export
 *   default function render(root: HTMLElement, ctx: { params: URLSearchParams, path: string }): (() => void) | void
 * The returned function is called when the player leaves the page.
 * URLs are the same as the old React app (#/capitals, #/map, …) so bookmarks keep working.
 */

export const ROUTES = {
  '/': { load: () => import('./views/home.js'), title: 'GeoQuest: learn geography the fun way', group: 'home' },
  '/capitals': { load: () => import('./views/capitals.js'), title: 'Capitals Quiz', group: 'learn' },
  '/map': { load: () => import('./views/map.js'), title: 'Map Quiz', group: 'learn' },
  '/flags': { load: () => import('./views/flags.js'), title: 'Flags Quiz', group: 'learn' },
  '/cities': { load: () => import('./views/cities.js'), title: 'World Cities', group: 'learn' },
  '/landmarks': { load: () => import('./views/landmarks.js'), title: 'Landmarks & Wonders', group: 'learn' },
  '/physical': { load: () => import('./views/physical.js'), title: 'Physical Geography', group: 'learn' },
  '/rivers': { load: () => import('./views/physical.js'), title: 'Rivers · Physical Geography', group: 'learn' },
  '/fillin': { load: () => import('./views/fillin.js'), title: 'Map Fill-In', group: 'learn' },
  '/silhouette': { load: () => import('./views/silhouette.js'), title: 'Silhouettes', group: 'learn' },
  '/neighbors': { load: () => import('./views/neighbors.js'), title: 'Borders & Neighbors', group: 'learn' },
  '/review': { load: () => import('./views/review.js'), title: 'Review', group: 'learn' },
  '/krillion': { load: () => import('./views/krillion.js'), title: 'Krillion Geography', group: 'play' },
  '/atlas': { load: () => import('./views/atlas.js'), title: 'Atlas Duel', group: 'play' },
  '/hop': { load: () => import('./views/hop.js'), title: 'Country Hop', group: 'play' },
  '/news': { load: () => import('./views/news.js'), title: 'Daily News Geography', group: 'play' },
  '/explorer': { load: () => import('./views/explorer.js'), title: 'Atlas Explorer', group: 'me' },
  '/progress': { load: () => import('./views/progress.js'), title: 'My Progress', group: 'me' },
};

export function currentPath() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path: ROUTES[path] ? path : '/', params: new URLSearchParams(query) };
}

export function navigate(path) {
  if (location.hash === `#${path}`) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = path;
}

/**
 * @param {HTMLElement} root
 * @param {(path: string, route: any) => void} onChange  called after each navigation (nav highlighting etc.)
 */
export function startRouter(root, onChange) {
  let cleanup = null;
  let token = 0;

  async function go() {
    const my = ++token;
    const { path, params } = currentPath();
    const route = ROUTES[path];
    onChange(path, route);
    try {
      cleanup?.();
    } catch (e) {
      console.error(e);
    }
    cleanup = null;
    let mod;
    try {
      mod = await route.load();
    } catch (e) {
      console.error(e);
      root.textContent = 'Could not load this page. Check your connection and refresh.';
      return;
    }
    if (my !== token) return;
    root.replaceChildren();
    window.scrollTo(0, 0);
    document.title = path === '/' ? route.title : `${route.title} · GeoQuest`;
    const res = mod.default(root, { params, path });
    cleanup = typeof res === 'function' ? res : null;
  }

  window.addEventListener('hashchange', go);
  go();
}
