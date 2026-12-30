import '../../css/views/progress.css';
import { store } from '../store/progress.js';
import { isLearned, isMastered, strength } from '../engine/srs.js';
import { labelForKey } from '../engine/quizBuilder.js';
import { COUNTRIES, CONTINENTS, CONTINENT_META } from '../data/countries.js';
import { SUBDIVISIONS, REGIONS } from '../data/subdivisions.js';
import { RIVERS } from '../data/rivers.js';
import { PHYSICAL_PACKS, WORLD_CITIES, WORLD_LANDMARKS } from '../data/worldFeatures.js';
import { h, mount, scope } from '../lib/dom.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead } from '../components/ui.js';

/** Mastery colour ramp (shared by the map and its legend). */
const RAMP = [
  { max: 0.3, color: 'hsl(8 85% 72%)', label: 'Learning' },
  { max: 0.6, color: 'hsl(43 95% 62%)', label: 'Getting there' },
  { max: 0.9, color: 'hsl(110 50% 58%)', label: 'Strong' },
  { max: Infinity, color: 'hsl(152 60% 38%)', label: 'Mastered' },
];

/** @param {number} s card strength 0..1 */
function strengthColor(s) {
  if (s <= 0) return '';
  return RAMP.find((r) => s < r.max).color;
}

/**
 * Average card strength per map unit → fill colour.
 * @param {Record<string, any>} cards
 * @param {'world'|string} mapView
 */
function masteryFills(cards, mapView) {
  const f = {};
  const add = (id, keys) => {
    const ks = keys.filter((k) => cards[k]);
    if (!ks.length) return;
    const avg = ks.reduce((a, k) => a + strength(cards[k]), 0) / ks.length;
    const col = strengthColor(Math.max(avg, 0.01));
    if (col) f[id] = col;
  };
  if (mapView === 'world') {
    for (const c of COUNTRIES) add(c.id, [`capital:${c.id}`, `map:world:${c.id}`, `mapname:world:${c.id}`, `flag:${c.id}`]);
  } else {
    for (const u of SUBDIVISIONS[mapView]) add(u.id, [`map:${mapView}:${u.id}`, `mapname:${mapView}:${u.id}`, `statecap:${mapView}:${u.id}`]);
  }
  return f;
}

/**
 * One bar per quiz: % learned (right last time) and % mastered (solid across ~3 weeks of reviews).
 * An item counts if any of its quiz formats (e.g. country→capital or capital→country) qualifies.
 * @param {Record<string, any>} cards
 */
function masteryBars(cards) {
  const pcts = (items) => ({
    learned: Math.round((items.filter((ks) => ks.some((k) => isLearned(cards[k]))).length / items.length) * 100),
    pct: Math.round((items.filter((ks) => ks.some((k) => isMastered(cards[k]))).length / items.length) * 100),
  });
  const ids = (prefix, list) => list.map((x) => prefix.split('|').map((p) => p + x.id));
  return [
    { label: '🏛️ Capitals', ...pcts(ids('capital:|capitalrev:', COUNTRIES)), color: 'var(--sun)' },
    { label: '🗺️ World map', ...pcts(ids('map:world:|mapname:world:', COUNTRIES)), color: 'var(--leaf)' },
    { label: '🚩 Flags', ...pcts(ids('flag:|flagrev:', COUNTRIES)), color: 'var(--coral)' },
    { label: '🏙️ World Cities', ...pcts(ids('city:', WORLD_CITIES)), color: 'var(--ocean)' },
    { label: '🗿 Landmarks', ...pcts(ids('landmark:', WORLD_LANDMARKS)), color: 'var(--coral)' },
    { label: '🌊 Rivers', ...pcts(ids('river:', RIVERS)), color: 'var(--ocean)' },
    ...PHYSICAL_PACKS.map((p) => ({
      label: `${p.emoji} ${p.title}`,
      ...pcts(ids(`phys:${p.kind}:`, p.items)),
      color: p.kind === 'water' ? 'var(--ocean)' : p.kind === 'mountain' ? 'var(--leaf)' : 'var(--sun)',
    })),
    ...Object.keys(REGIONS).map((k) => ({ label: `${REGIONS[k].emoji} ${REGIONS[k].name}`, ...pcts(ids(`map:${k}:|mapname:${k}:`, SUBDIVISIONS[k])), color: REGIONS[k].color })),
    ...CONTINENTS.map((c) => ({
      label: `${CONTINENT_META[c].emoji} ${c} capitals`,
      ...pcts(ids('capital:|capitalrev:', COUNTRIES.filter((x) => x.continent === c))),
      color: CONTINENT_META[c].color,
    })),
  ];
}

/**
 * "My Progress": stats, mastery map, mastery by quiz, trouble spots, settings and backup.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export default function render(root) {
  const sc = scope();
  /** @type {'world'|string} */
  let mapView = 'world';
  let importMsg = '';

  // ---------- persistent elements ----------
  const stats = h('div', { class: 'p-stats' });

  const mapPicker = h('div', { class: 'p-map-picker' });
  const map = createGeoMap({ map: mapView, fills: masteryFills(store.state.cards, mapView), label: 'Mastery map' });
  const legendItem = (bg, text) => h('span', null, h('i', { style: { background: bg } }), text);
  const mapCard = h('div', { class: 'card visual-card p-map-card' },
    mapPicker,
    map.el,
    h('div', { class: 'legend p-legend' }, legendItem('var(--land)', 'Not started'), RAMP.map((r) => legendItem(r.color, r.label))));

  const barsBox = h('div', { class: 'bars' });
  const barsCard = h('details', { class: 'card p-section', id: 'mastery-by-quiz', open: true },
    h('summary', null, h('h3', null, 'Mastery by quiz')),
    h('p', { class: 'tiny p-explain' },
      h('b', null, '✅ Learned'), ': you got it right the last time it was asked (light bar).', h('br'),
      h('b', null, '⭐ Mastered'), ': you kept getting it right as GeoQuest spaced the reviews out (1 day → 3 days → ~1 week → 3+ weeks). It takes a few sessions over a couple of weeks (solid bar).'),
    barsBox);

  const troubleBox = h('div');
  const troubleCount = h('span', { class: 'p-count' });
  const troubleCard = h('details', { class: 'card p-section', id: 'trouble-spots', open: true },
    h('summary', null, h('h3', null, 'Trouble spots 🎯 ', troubleCount)),
    troubleBox);

  const settingsBox = h('div');
  const importMsgEl = h('p', { class: 'tiny p-import-msg', 'aria-live': 'polite' });
  const fileInput = h('input', {
    type: 'file', accept: 'application/json', hidden: true,
    onchange: () => {
      const f = fileInput.files?.[0];
      if (f) doImport(f);
    },
  });
  const settingsCard = h('div', { class: 'card p-settings' },
    h('h3', null, 'Settings ⚙️'),
    settingsBox,
    h('h4', { class: 'p-backup-title' }, 'Backup'),
    h('p', { class: 'tiny' }, 'Progress is saved in this browser. Export it to back it up or move it to another device.'),
    h('div', { class: 'row p-backup' },
      h('button', { id: 'export-progress', type: 'button', class: 'btn ghost small', onclick: doExport }, '⬇️ Export'),
      h('button', { id: 'import-progress', type: 'button', class: 'btn ghost small', onclick: () => fileInput.click() }, '⬆️ Import'),
      h('button', { id: 'reset-progress', type: 'button', class: 'btn ghost small', onclick: doReset }, '🗑️ Reset'),
      fileInput),
    importMsgEl);

  mount(root, h('div', { class: 'fade-in progress-page' },
    pageHead({ emoji: '📈', color: 'var(--leaf-soft)', title: 'My Progress', sub: 'Everything GeoQuest remembers about what you know.' }),
    stats,
    h('div', { class: 'p-layout' }, mapCard, barsCard),
    h('div', { class: 'p-bottom' }, troubleCard, settingsCard)));

  // ---------- actions ----------
  function doExport() {
    const blob = new Blob([store.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `geoquest-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    sc.timeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function doImport(f) {
    const ok = store.importData(await f.text());
    fileInput.value = ''; // allow picking the same file again
    importMsg = ok ? '✅ Progress imported!' : '❌ That file doesn’t look like a GeoQuest export.';
    renderImportMsg();
  }

  function doReset() {
    if (confirm('Reset ALL progress? This cannot be undone.')) store.resetAll();
  }

  // ---------- rendering ----------
  function renderStats(s) {
    const cards = Object.values(s.cards);
    const mastered = cards.filter((c) => isMastered(c)).length;
    const learned = cards.filter((c) => isLearned(c)).length;
    const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
    const stat = (big, small, title) => h('div', { class: 'card big-stat', title }, h('b', null, big), h('span', { class: 'muted' }, small));
    mount(stats,
      stat(`🔥 ${s.streakDays}`, 'day streak'),
      stat(`⚡ ${s.xp}`, 'XP earned'),
      stat(`✅ ${learned} · ⭐ ${mastered}`, 'learned · mastered', 'Learned = right the last time it was asked. Mastered = remembered across spaced reviews for about 3 weeks.'),
      stat(`🎯 ${accuracy}%`, `accuracy (${s.answered} answers)`));
  }

  function renderMapPicker() {
    mount(mapPicker, optionGroup({
      id: 'pmap',
      title: 'Mastery map',
      value: mapView,
      options: [{ value: 'world', label: '🌍 World' }, ...Object.keys(REGIONS).map((k) => ({ value: k, label: `${REGIONS[k].emoji} ${REGIONS[k].name}` }))],
      onChange: (v) => {
        if (v === mapView) return;
        mapView = v;
        renderMapPicker();
        renderMap(store.state);
      },
    }));
  }

  function renderMap(s) {
    map.update({ map: mapView, fills: masteryFills(s.cards, mapView) });
  }

  function renderBars(s) {
    mount(barsBox, masteryBars(s.cards).map((b) =>
      h('div', { class: 'bar-row', title: `${b.learned}% learned · ${b.pct}% mastered` },
        h('span', { class: 'bar-label' }, b.label),
        h('div', { class: 'track stacked', role: 'img', 'aria-label': `${b.learned}% learned, ${b.pct}% mastered` },
          h('div', { class: 'learned', style: { width: `${b.learned}%`, background: b.color } }),
          h('div', { style: { width: `${b.pct}%`, background: b.color } })),
        h('span', { class: 'tiny bar-pct' }, `✅${b.learned}% ⭐${b.pct}%`))));
  }

  function renderTrouble(s) {
    const trouble = Object.entries(s.cards)
      .filter(([, c]) => c.lapses > 0)
      .sort((a, b) => b[1].lapses - a[1].lapses || strength(a[1]) - strength(b[1]))
      .slice(0, 16);
    troubleCount.textContent = trouble.length ? `(${trouble.length})` : '';
    mount(troubleBox, trouble.length
      ? h('div', { class: 'trouble' }, trouble.map(([k, c]) => h('span', null, `${labelForKey(k)} · missed ${c.lapses}×`)))
      : h('p', { class: 'muted' }, 'No trouble spots yet. Keep playing!'));
  }

  function renderSettings(s) {
    const st = s.settings;
    mount(settingsBox,
      optionGroup({ id: 'theme', title: 'Theme', value: st.theme, onChange: (v) => store.updateSettings({ theme: v }),
        options: [{ value: 'light', label: '☀️ Light' }, { value: 'dark', label: '🌙 Dark' }] }),
      optionGroup({ id: 'sound', title: 'Sound effects', value: st.sound ? 'on' : 'off', onChange: (v) => store.updateSettings({ sound: v === 'on' }),
        options: [{ value: 'on', label: '🔊 On' }, { value: 'off', label: '🔇 Off' }] }),
      optionGroup({ id: 'autospeak', title: 'Auto-pronounce place names', value: st.autoSpeak ? 'on' : 'off', onChange: (v) => store.updateSettings({ autoSpeak: v === 'on' }),
        options: [{ value: 'on', label: '🗣️ On' }, { value: 'off', label: '🔈 Tap only' }] }));
  }

  function renderImportMsg() {
    importMsgEl.textContent = importMsg;
    importMsgEl.hidden = !importMsg;
  }

  let lastCards = null;
  let lastSettings = null;
  function renderAll(s) {
    renderStats(s);
    if (s.cards !== lastCards) {
      lastCards = s.cards;
      renderMap(s);
      renderBars(s);
      renderTrouble(s);
    }
    if (s.settings !== lastSettings) {
      lastSettings = s.settings;
      renderSettings(s);
    }
  }

  renderMapPicker();
  renderAll(store.state);
  renderImportMsg();
  sc.add(store.subscribe(renderAll));

  return () => {
    sc.dispose();
    map.destroy();
  };
}
