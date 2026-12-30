import '../../css/views/home.css';
import { h, mount } from '../lib/dom.js';
import { store } from '../store/progress.js';
import { isLearned, isMastered } from '../engine/srs.js';
import { COUNTRIES } from '../data/countries.js';
import { RIVERS } from '../data/rivers.js';
import { PHYSICAL_PACKS, WORLD_CITIES, WORLD_LANDMARKS } from '../data/worldFeatures.js';
import { easternDateKey } from '../engine/krillionScoring.js';
import { createGlobe } from '../components/globe.js';

const PHYSICAL_TOTAL = RIVERS.length + PHYSICAL_PACKS.reduce((n, p) => n + p.items.length, 0);

const TILES = [
  { to: '/capitals', emoji: '🏛️', title: 'Capitals', desc: 'World + every continent. Multiple choice or type it.', bg: 'linear-gradient(135deg, hsl(38 95% 58%), hsl(18 90% 58%))', prefix: ['capital:', 'capitalrev:'], total: COUNTRIES.length },
  { to: '/map', emoji: '🗺️', title: 'Map Quiz', desc: 'World + 11 regional maps: US, Mexico, Puerto Rico, Canada, Brazil, India, Japan & more.', bg: 'linear-gradient(135deg, hsl(152 60% 42%), hsl(176 65% 38%))', prefix: ['map:world:', 'mapname:world:'], total: COUNTRIES.length },
  { to: '/flags', emoji: '🚩', title: 'Flags', desc: 'Stripes, stars, crescents. Can you name them all?', bg: 'linear-gradient(135deg, hsl(352 80% 60%), hsl(330 70% 55%))', prefix: ['flag:', 'flagrev:'], total: COUNTRIES.length },
  { to: '/cities', emoji: '🏙️', title: 'World Cities', desc: 'Pinpoint or name 35 major cities across every continent.', bg: 'linear-gradient(135deg, hsl(212 82% 52%), hsl(194 82% 46%))', prefix: ['city:'], total: WORLD_CITIES.length },
  { to: '/landmarks', emoji: '🗿', title: 'Landmarks', desc: 'Pinpoint or match 26 World Wonders & iconic monuments.', bg: 'linear-gradient(135deg, hsl(16 86% 56%), hsl(346 76% 54%))', prefix: ['landmark:'], total: WORLD_LANDMARKS.length },
  { to: '/physical', emoji: '🏔️', title: 'Physical', desc: 'Oceans & seas, 49 great rivers, mountain ranges, and deserts.', bg: 'linear-gradient(135deg, hsl(200 85% 50%), hsl(222 75% 52%))', prefix: ['river:', 'phys:water:', 'phys:mountain:', 'phys:desert:'], total: PHYSICAL_TOTAL },
  { to: '/fillin', emoji: '⌨️', title: 'Map Fill-In', desc: 'Type every country or state you can. Each one lights up on the map.', bg: 'linear-gradient(135deg, hsl(140 55% 42%), hsl(96 55% 42%))', prefix: ['naming:'], total: COUNTRIES.length },
  { to: '/silhouette', emoji: '🕵️', title: 'Silhouettes', desc: 'Guess the country from its shape. Distance and direction hints help.', bg: 'linear-gradient(135deg, hsl(230 45% 40%), hsl(262 50% 50%))', prefix: ['silhouette:'], total: COUNTRIES.length },
  { to: '/neighbors', emoji: '🤝', title: 'Neighbors', desc: 'Click every country that shares a border with the target.', bg: 'linear-gradient(135deg, hsl(184 70% 38%), hsl(204 70% 46%))', prefix: ['neighbors:'], total: COUNTRIES.filter((c) => c.borders?.length).length },
  { to: '/news', emoji: '📰', title: 'News Geography', desc: 'Today’s world headlines on the map, with a quick quiz.', bg: 'linear-gradient(135deg, hsl(4 70% 52%), hsl(24 85% 52%))' },
  { to: '/krillion', emoji: '🦐', title: 'Krillion', desc: 'Daily timed trivia. The rarer your answer, the more points.', bg: 'linear-gradient(135deg, hsl(256 65% 60%), hsl(285 60% 55%))' },
  { to: '/atlas', emoji: '🔤', title: 'Atlas Duel', desc: 'Country word-chain vs a bot. Last letter → first letter!', bg: 'linear-gradient(135deg, hsl(170 60% 40%), hsl(140 55% 42%))' },
  { to: '/explorer', emoji: '🔎', title: 'Atlas Explorer', desc: 'Search or tap any country: flag, capital, neighbours, fun facts.', bg: 'linear-gradient(135deg, hsl(48 90% 50%), hsl(30 90% 54%))' },
  { to: '/hop', emoji: '🧭', title: 'Country Hop', desc: 'Find the shortest land route between two countries.', bg: 'linear-gradient(135deg, hsl(28 90% 55%), hsl(45 95% 52%))' },
];

/** % of a tile's items answered right the last time they were asked. */
function tilePct(cards, t) {
  if (!t.prefix) return null;
  const items = new Set();
  for (const [k, c] of Object.entries(cards)) {
    const p = t.prefix.find((x) => k.startsWith(x));
    if (p && isLearned(c)) items.add(k.slice(p.length));
  }
  return Math.min(100, Math.round((items.size / t.total) * 100));
}

export default function render(root) {
  const s = store.state;
  const now = Date.now();
  const vals = Object.values(s.cards);
  const due = vals.filter((c) => c.due <= now).length;
  const learned = vals.filter(isLearned).length;
  const mastered = vals.filter(isMastered).length;
  const dailyDone = !!s.krillionDaily[easternDateKey()];
  const globe = createGlobe({ autoRotate: true, maxSize: 460 });

  const stat = (icon, n, label, title) => h('div', { class: 'hero-stat', title }, h('b', null, `${icon} ${n.toLocaleString()}`), h('span', null, label));

  mount(root, h('div', { class: 'fade-in home' },
    h('section', { class: 'hero' },
      h('div', { class: 'hero-text' },
        h('h1', null, 'Explore the world, ', h('br'), 'one quiz at a time ', h('span', { class: 'wave' }, '🌍')),
        h('p', { class: 'hero-lead' }, 'GeoQuest remembers what you know. Places you miss come back more often; places you’ve mastered come back less.'),
        h('div', { class: 'hero-ctas' },
          h('a', { id: 'hero-review', class: 'btn coral big', href: due > 0 ? '#/review' : '#/capitals' }, due > 0 ? `Review ${due} due ⏰` : 'Start learning 🚀'),
          h('a', { class: 'btn ghost big', href: '#/krillion' }, dailyDone ? 'Krillion ✓' : 'Daily Krillion 🦐')),
        h('div', { class: 'hero-stats' },
          stat('🔥', s.streakDays, 'day streak'),
          stat('✅', learned, 'learned', 'Got it right the last time it was asked'),
          stat('⭐', mastered, 'mastered', 'Remembered across spaced reviews for about 3 weeks'),
          stat('⚡', s.xp, 'XP'))),
      h('div', { class: 'hero-globe' }, globe.el, h('span', { class: 'tiny' }, 'Drag the globe to spin it ✋'))),
    due > 0
      ? h('div', { class: 'card review-banner' },
          h('span', { class: 'big-emoji' }, '🧠'),
          h('div', { class: 'grow' }, h('h3', null, `${due} facts are ready for review`), h('span', { class: 'muted' }, 'Reviewing right before you’d forget is the fastest way to learn.')),
          h('a', { class: 'btn sun', href: '#/review' }, 'Review now'))
      : null,
    h('h2', null, 'Pick your adventure'),
    h('div', { class: 'grid quiz-grid' }, TILES.map((t) => {
      const p = tilePct(s.cards, t);
      return h('a', { href: `#${t.to}`, class: 'quiz-tile', id: `tile-${t.to.slice(1)}`, style: { background: t.bg } },
        h('span', { class: 'tile-blob' }), h('span', { class: 'tile-blob b2' }),
        h('div', { class: 'tile-body' }, h('span', { class: 'tile-emoji' }, t.emoji), h('h3', null, t.title), h('p', null, t.desc)),
        h('div', { class: 'tile-foot' }, h('span', null, 'Play →'),
          p !== null ? h('span', { class: 'mini-ring', style: { '--p': p }, 'data-label': `${p}%`, title: `${p}% learned` }) : null));
    }))));

  return () => globe.destroy();
}
