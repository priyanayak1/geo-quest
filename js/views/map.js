import { h, mount } from '../lib/dom.js';
import { CONTINENTS, CONTINENT_META } from '../data/countries.js';
import { PACK_OPTIONS, scopeLabel } from '../data/packs.js';
import { REGIONS } from '../data/subdivisions.js';
import { mapItems, mapQuestion } from '../engine/quizBuilder.js';
import { isLearned, isMastered } from '../engine/srs.js';
import { store } from '../store/progress.js';
import { quizSession } from '../lib/session.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

const LEARNED_FILL = 'color-mix(in srgb, var(--good) 30%, var(--land))';
const MASTERED_FILL = 'color-mix(in srgb, var(--good) 75%, var(--land))';

/** Map quiz: find countries / states on the map, or name the highlighted one. */
export default function render(root) {
  let map = 'world';
  let scope = 'World';
  let regionSubset = 'major'; // 'major' | 'all' for regions with majorLabel (e.g. Puerto Rico)
  let mode = 'click';
  let capitals = true;
  let preview = null;

  const session = quizSession(root, showSetup);
  const continent = () => (map === 'world' ? scope : undefined);
  const isMajorOnly = () => map !== 'world' && !!REGIONS[map]?.majorLabel && regionSubset === 'major';
  const askCapitals = () => map !== 'world' && !REGIONS[map]?.noCapitalBonus && capitals;
  const build = () => {
    const items = mapItems(map, continent(), isMajorOnly());
    return items.map((it) => mapQuestion(map, it, items, mode, askCapitals(), continent()));
  };

  function showSetup() {
    const items = mapItems(map, continent(), isMajorOnly());
    const prefix = mode === 'click' ? `map:${map}:` : `mapname:${map}:`;
    const cards = store.state.cards;
    const fills = {};
    for (const it of items) {
      const c = cards[prefix + it.id];
      if (isMastered(c)) fills[it.id] = MASTERED_FILL;
      else if (isLearned(c)) fills[it.id] = LEARNED_FILL;
    }
    const mastered = items.filter((it) => isMastered(cards[prefix + it.id])).length;
    const learned = items.filter((it) => isLearned(cards[prefix + it.id])).length;
    const reg = map !== 'world' ? REGIONS[map] : null;
    const label = map === 'world' ? scopeLabel(scope) : reg.name;
    const unit = map === 'world' ? 'countries' : (isMajorOnly() ? reg.majorLabel.toLowerCase() : reg.unitPlural);

    const opts = { map, continent: continent(), clickable: map === 'world' && scope !== 'World' ? new Set(items.map((it) => it.id)) : undefined, fills, label: `${label} preview` };
    if (preview) preview.update(opts);
    else preview = createGeoMap(opts);

    const set = (fn) => (v) => (fn(v), showSetup());
    mount(root, h('div', { class: 'fade-in' },
      pageHead({ emoji: '🗺️', color: 'var(--leaf-soft)', title: 'Map Quiz', sub: 'Find countries, states, provinces and municipalities on the map.' }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({ id: 'map', title: 'Map', value: map, onChange: set((v) => (map = v)),
            options: [{ value: 'world', label: '🌍 World' }, ...Object.keys(REGIONS).map((k) => ({ value: k, label: `${REGIONS[k].emoji} ${REGIONS[k].name}` }))] }),
          map === 'world' ? optionGroup({ id: 'continent', title: 'Zoom to', value: scope, onChange: set((v) => (scope = v)),
            options: [{ value: 'World', label: 'Whole world' }, ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` }))] }) : null,
          map === 'world' ? optionGroup({ id: 'pack', title: 'Themed packs', value: scope, onChange: set((v) => (scope = v)),
            options: PACK_OPTIONS }) : null,
          reg?.majorLabel ? optionGroup({ id: 'subset', title: 'Set', value: regionSubset, onChange: set((v) => (regionSubset = v)),
            options: [
              { value: 'major', label: `⭐ ${reg.majorLabel} (${mapItems(map, undefined, true).length})` },
              { value: 'all', label: `All ${reg.unitPlural} (${mapItems(map, undefined, false).length})` },
            ] }) : null,
          optionGroup({ id: 'mode', title: 'How to answer', value: mode, onChange: set((v) => (mode = v)),
            options: [{ value: 'click', label: '👆 Find it on the map' }, { value: 'mcq', label: '🔘 Name it (choices)' }, { value: 'type', label: '⌨️ Name it (type)' }] }),
          reg && !reg.noCapitalBonus ? optionGroup({ id: 'capitals', title: 'Capital bonus round', value: capitals ? 'on' : 'off', onChange: set((v) => (capitals = v === 'on')),
            options: [{ value: 'on', label: '🏛️ Ask the capital after each one' }, { value: 'off', label: 'Locations only' }] }) : null,
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => {
            preview?.destroy();
            preview = null;
            session.start({ title: `${label} map`, quizKey: `map:${map}:${map === 'world' ? scope : regionSubset}:${mode}`, build });
          })),
        h('div', { class: 'card soft visual-card' },
          preview.el,
          h('p', { class: 'muted map-stats' },
            h('b', null, items.length), ` ${unit} · `,
            h('span', { style: { color: LEARNED_FILL } }, '■'), ` ${learned} learned · `,
            h('span', { style: { color: 'var(--good)' } }, '■'), ` ${mastered} mastered`)))));
  }

  showSetup();
  return () => {
    session.dispose();
    preview?.destroy();
  };
}
