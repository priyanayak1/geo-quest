import { startRouter } from './router.js';
import { store } from './store/progress.js';
import { h, mount } from './lib/dom.js';

/** Every destination, grouped the way the phone tab bar groups them. */
export const NAV = {
  learn: [
    { to: '/capitals', emoji: '🏛️', label: 'Capitals' },
    { to: '/map', emoji: '🗺️', label: 'Maps' },
    { to: '/flags', emoji: '🚩', label: 'Flags' },
    { to: '/cities', emoji: '🏙️', label: 'Cities' },
    { to: '/landmarks', emoji: '🗿', label: 'Landmarks' },
    { to: '/physical', emoji: '🏔️', label: 'Physical' },
    { to: '/fillin', emoji: '⌨️', label: 'Fill-In' },
    { to: '/silhouette', emoji: '🕵️', label: 'Silhouettes' },
    { to: '/neighbors', emoji: '🤝', label: 'Neighbors' },
    { to: '/review', emoji: '🧠', label: 'Review' },
  ],
  play: [
    { to: '/krillion', emoji: '🦐', label: 'Krillion' },
    { to: '/atlas', emoji: '🔤', label: 'Atlas Duel' },
    { to: '/hop', emoji: '🧭', label: 'Country Hop' },
    { to: '/news', emoji: '📰', label: 'News' },
  ],
};

const DESKTOP_GROUPS = [
  { id: 'learn', emoji: '📚', label: 'Learn', items: NAV.learn },
  { id: 'play', emoji: '🎮', label: 'Play', items: NAV.play },
];
const DESKTOP_LINKS = [
  { to: '/explorer', emoji: '🔎', label: 'Explorer' },
  { to: '/progress', emoji: '📈', label: 'Me' },
];
const TABS = [
  { id: 'home', emoji: '🏠', label: 'Home', to: '/' },
  { id: 'learn', emoji: '📚', label: 'Learn', sheet: 'learn' },
  { id: 'play', emoji: '🎮', label: 'Play', sheet: 'play' },
  { id: 'me', emoji: '📈', label: 'Me', to: '/progress' },
];

const desktopNav = document.getElementById('desktop-nav');
const tabbar = document.getElementById('tabbar');
const sheet = document.getElementById('sheet');
const backdrop = document.getElementById('sheet-backdrop');

function closeMenus() {
  for (const d of desktopNav.querySelectorAll('.nav-drop')) {
    d.querySelector('.nav-btn').setAttribute('aria-expanded', 'false');
    d.querySelector('.nav-menu').hidden = true;
  }
}

mount(desktopNav, [
  ...DESKTOP_GROUPS.map((g) => {
    const menu = h('div', { class: 'nav-menu', role: 'menu', hidden: true },
      g.items.map((n) => h('a', { href: `#${n.to}`, role: 'menuitem', 'data-to': n.to, onclick: closeMenus }, `${n.emoji} ${n.label}`)));
    const btn = h('button', {
      type: 'button',
      class: 'nav-btn',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      onclick: (e) => {
        e.stopPropagation();
        const open = menu.hidden;
        closeMenus();
        if (open) {
          menu.hidden = false;
          btn.setAttribute('aria-expanded', 'true');
        }
      },
    }, `${g.emoji} ${g.label} ▾`);
    return h('div', { class: 'nav-drop', 'data-group': g.id }, btn, menu);
  }),
  ...DESKTOP_LINKS.map((n) => h('a', { href: `#${n.to}`, 'data-to': n.to }, `${n.emoji} ${n.label}`)),
]);

document.addEventListener('click', (e) => {
  if (!desktopNav.contains(e.target)) closeMenus();
});
mount(tabbar, TABS.map((t) =>
  t.to
    ? h('a', { href: `#${t.to}`, class: 'tab', 'data-tab': t.id }, h('span', { class: 'tab-emoji' }, t.emoji), h('span', null, t.label))
    : h('button', { type: 'button', class: 'tab', 'data-tab': t.id, 'aria-haspopup': 'dialog', onclick: () => openSheet(t.sheet) }, h('span', { class: 'tab-emoji' }, t.emoji), h('span', null, t.label)),
));

function openSheet(which) {
  document.getElementById('sheet-title').textContent = which === 'learn' ? 'Learn 📚' : 'Play 🎮';
  mount(document.getElementById('sheet-grid'), NAV[which].map((n) =>
    h('a', { href: `#${n.to}`, class: 'sheet-item', onclick: closeSheet }, h('span', { class: 'sheet-emoji' }, n.emoji), h('span', null, n.label))));
  sheet.hidden = false;
  backdrop.hidden = false;
  requestAnimationFrame(() => document.body.classList.add('sheet-open'));
  sheet.querySelector('a')?.focus({ preventScroll: true });
}
function closeSheet() {
  document.body.classList.remove('sheet-open');
  setTimeout(() => {
    sheet.hidden = true;
    backdrop.hidden = true;
  }, 200);
}
backdrop.addEventListener('click', closeSheet);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!sheet.hidden) closeSheet();
    closeMenus();
  }
});

// header stats + theme
function syncShell(s) {
  document.documentElement.dataset.theme = s.settings.theme;
  document.getElementById('stat-streak').textContent = `🔥 ${s.streakDays}`;
  document.getElementById('stat-xp').textContent = `⚡ ${s.xp}`;
  document.getElementById('theme-toggle').textContent = s.settings.theme === 'dark' ? '☀️' : '🌙';
}
document.getElementById('theme-toggle').addEventListener('click', () =>
  store.updateSettings({ theme: store.state.settings.theme === 'dark' ? 'light' : 'dark' }));
syncShell(store.state);
store.subscribe(syncShell);

startRouter(document.getElementById('app'), (path, route) => {
  closeMenus();
  for (const a of desktopNav.querySelectorAll('a')) a.classList.toggle('active', path.startsWith(a.dataset.to));
  for (const d of desktopNav.querySelectorAll('.nav-drop')) {
    const hasActive = !!d.querySelector('a.active');
    d.querySelector('.nav-btn').classList.toggle('active', hasActive);
  }
  for (const t of tabbar.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === route.group);
  if (!sheet.hidden) closeSheet();
});

// Offline support + "install as an app" (production builds only).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
