import '../../css/views/fillin.css';
import { h, mount, focusIfDesktop } from '../lib/dom.js';
import { CONTINENTS, CONTINENT_META } from '../data/countries.js';
import { PACK_OPTIONS, scopeLabel } from '../data/packs.js';
import { REGIONS } from '../data/subdivisions.js';
import { mapItems, mapQuestion } from '../engine/quizBuilder.js';
import { matchNamingInput, namingCardKey, namingItems } from '../engine/naming.js';
import { isLearned, isMastered } from '../engine/srs.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { quizSession } from '../lib/session.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

const LEARNED_FILL = 'color-mix(in srgb, var(--good) 30%, var(--land))';
const MASTERED_FILL = 'color-mix(in srgb, var(--good) 75%, var(--land))';

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function render(root) {
  let map = 'world';
  let scope = 'Europe';
  let regionSubset = 'major';
  let mode = 'fillin'; // 'fillin' | 'type' | 'mcq'
  let preview = null;
  let activeMap = null;
  let timerId = null;

  const session = quizSession(root, showSetup);
  const continent = () => (map === 'world' ? scope : undefined);
  const isMajorOnly = () => map !== 'world' && !!REGIONS[map]?.majorLabel && regionSubset === 'major';

  function stopFillIn() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (activeMap) {
      activeMap.destroy();
      activeMap = null;
    }
  }

  function showSetup() {
    stopFillIn();
    const items = namingItems(map, continent() ?? 'World', isMajorOnly());
    const prefix = mode === 'fillin' ? (map === 'world' ? 'naming:' : `naming:${map}:`) : `mapname:${map}:`;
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

    const opts = {
      map,
      continent: continent(),
      clickable: map === 'world' && scope !== 'World' ? new Set(items.map((it) => it.id)) : undefined,
      fills,
      label: `${label} preview`,
    };
    if (preview) preview.update(opts);
    else preview = createGeoMap(opts);

    const set = (fn) => (v) => (fn(v), showSetup());
    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '⌨️',
        color: 'var(--leaf-soft)',
        title: 'Map Fill-In & Naming',
        sub: 'Type every country or state you know to light up the map, or name highlighted places one by one.',
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'fillin-mode',
            title: 'Quiz format',
            value: mode,
            onChange: set((v) => (mode = v)),
            options: [
              { value: 'fillin', label: '⌨️ Fill-In (name all)' },
              { value: 'type', label: '📍 Name highlighted (type)' },
              { value: 'mcq', label: '🔘 Name highlighted (choices)' },
            ],
          }),
          optionGroup({
            id: 'fillin-map',
            title: 'Map',
            value: map,
            onChange: set((v) => (map = v)),
            options: [
              { value: 'world', label: '🌍 World' },
              ...Object.keys(REGIONS).map((k) => ({ value: k, label: `${REGIONS[k].emoji} ${REGIONS[k].name}` })),
            ],
          }),
          map === 'world'
            ? optionGroup({
                id: 'fillin-continent',
                title: 'Region',
                value: scope,
                onChange: set((v) => (scope = v)),
                options: [
                  { value: 'World', label: 'Whole world' },
                  ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` })),
                ],
              })
            : null,
          map === 'world'
            ? optionGroup({
                id: 'fillin-pack',
                title: 'Themed packs',
                value: scope,
                onChange: set((v) => (scope = v)),
                options: PACK_OPTIONS,
              })
            : null,
          reg?.majorLabel
            ? optionGroup({
                id: 'fillin-subset',
                title: 'Set',
                value: regionSubset,
                onChange: set((v) => (regionSubset = v)),
                options: [
                  { value: 'major', label: `⭐ ${reg.majorLabel} (${namingItems(map, undefined, true).length})` },
                  { value: 'all', label: `All ${reg.unitPlural} (${namingItems(map, undefined, false).length})` },
                ],
              })
            : null,
          mode !== 'fillin' ? sizeAndOrder(showSetup) : null,
          startBar(mode === 'fillin' ? 'Start Fill-In 🚀' : 'Start Quiz 🚀', () => {
            preview?.destroy();
            preview = null;
            if (mode === 'fillin') {
              startFillIn();
            } else {
              const build = () => {
                const mItems = mapItems(map, continent(), isMajorOnly());
                return mItems.map((it) => mapQuestion(map, it, mItems, mode, false, continent()));
              };
              session.start({
                title: `${label} naming`,
                quizKey: `naming:${map}:${map === 'world' ? scope : regionSubset}:${mode}`,
                build,
              });
            }
          })),
        h('div', { class: 'card soft visual-card' },
          preview.el,
          h('p', { class: 'muted map-stats' },
            h('b', null, items.length), ' places · ',
            h('span', { style: { color: LEARNED_FILL } }, '■'), ` ${learned} learned · `,
            h('span', { style: { color: 'var(--good)' } }, '■'), ` ${mastered} mastered`)))));
  }

  function startFillIn() {
    stopFillIn();
    const pool = namingItems(map, continent() ?? 'World', isMajorOnly());
    const reg = map !== 'world' ? REGIONS[map] : null;
    const label = map === 'world' ? scopeLabel(scope) : reg.name;
    const found = new Set();
    const marks = {};
    let ended = false;
    const startedAt = Date.now();

    const countEl = h('span', { class: 'fillin-pill', id: 'fillin-count' }, `0 / ${pool.length}`);
    const timerEl = h('span', { class: 'fillin-pill', id: 'fillin-timer' }, '00:00');
    const inputEl = h('input', {
      type: 'text',
      id: 'fillin-input',
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      placeholder: 'Type a name (USA, UK, DRC, Czechia… match automatically)',
      'aria-label': 'Type a country or region name',
    });
    const giveUpBtn = h('button', { type: 'button', class: 'btn ghost', id: 'fillin-giveup' }, 'Give up & reveal');
    const againBtn = h('button', { type: 'button', class: 'btn coral', id: 'fillin-again', hidden: true }, 'Play again');
    const statusEl = h('p', { class: 'fillin-status', 'aria-live': 'polite' }, 'Start typing any place above to light it up on the map.');
    const checklistEl = h('div', { class: 'fillin-checklist' });

    activeMap = createGeoMap({
      map,
      continent: continent(),
      clickable: map === 'world' && scope !== 'World' ? new Set(pool.map((x) => x.id)) : undefined,
      marks,
      colorful: false,
      label: `${label} fill-in map`,
    });

    function renderChecklist() {
      const nodes = pool.map((it) => {
        if (found.has(it.id)) {
          return h('div', { class: 'fillin-item found' }, h('span', null, it.name), h('span', null, '✓'));
        }
        if (ended) {
          return h('div', { class: 'fillin-item missed' }, h('span', null, it.name), h('span', null, '×'));
        }
        return h('div', { class: 'fillin-item' }, h('span', null, `${it.subregion.split(' ')[0]} · •••`));
      });
      checklistEl.replaceChildren(...nodes);
    }

    function finish(won) {
      if (ended) return;
      ended = true;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      inputEl.disabled = true;
      giveUpBtn.hidden = true;
      againBtn.hidden = false;
      for (const it of pool) {
        if (!found.has(it.id)) {
          marks[it.id] = 'miss';
          store.recordAnswer(namingCardKey(map, it.id), 0);
        }
      }
      activeMap.update({ marks: { ...marks } });
      const secs = Math.round((Date.now() - startedAt) / 1000);
      if (won) {
        celebrate(0.8);
        statusEl.className = 'fillin-status good';
        statusEl.textContent = `Amazing! All ${pool.length} named in ${formatTimer(secs)}!`;
      } else {
        const pct = Math.round((found.size / Math.max(1, pool.length)) * 100);
        statusEl.className = 'fillin-status bad';
        statusEl.textContent = `Named ${found.size} of ${pool.length} (${pct}%). Missed places are highlighted in red.`;
      }
      renderChecklist();
    }

    function acceptMatch(match) {
      found.add(match.item.id);
      marks[match.item.id] = 'ok';
      store.recordAnswer(namingCardKey(map, match.item.id), 5);
      sfx.correct();
      activeMap.update({ marks: { ...marks } });
      inputEl.value = '';
      countEl.textContent = `${found.size} / ${pool.length}`;
      statusEl.className = 'fillin-status good';
      statusEl.textContent = `✓ ${match.item.name}`;
      renderChecklist();
      if (found.size === pool.length) finish(true);
    }

    inputEl.addEventListener('input', () => {
      if (ended) return;
      const remaining = pool.filter((it) => !found.has(it.id));
      const match = matchNamingInput(inputEl.value, remaining, { useFuzzy: false, allPool: pool });
      if (match) acceptMatch(match);
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || ended) return;
      e.preventDefault();
      const remaining = pool.filter((it) => !found.has(it.id));
      const match = matchNamingInput(inputEl.value, remaining, { useFuzzy: true, allPool: pool });
      if (match) {
        acceptMatch(match);
      } else if (inputEl.value.trim()) {
        sfx.wrong();
        statusEl.className = 'fillin-status bad';
        statusEl.textContent = `No remaining match for “${inputEl.value.trim()}”.`;
      }
    });

    giveUpBtn.addEventListener('click', () => finish(false));
    againBtn.addEventListener('click', startFillIn);

    timerId = setInterval(() => {
      if (!ended) timerEl.textContent = formatTimer(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    mount(root, h('div', { class: 'fade-in' },
      h('div', { class: 'fillin-head' },
        h('button', { type: 'button', class: 'btn ghost', onclick: showSetup }, '← Setup'),
        h('h2', null, `Fill-In · ${label}`),
        h('div', { class: 'fillin-stats' }, countEl, timerEl)),
      h('div', { class: 'fillin-bar' }, inputEl, giveUpBtn, againBtn),
      statusEl,
      h('div', { class: 'card soft fillin-map-card' }, activeMap.el),
      h('div', { class: 'card' },
        h('strong', null, `Checklist (${pool.length})`),
        checklistEl)));

    renderChecklist();
    focusIfDesktop(inputEl);
  }

  showSetup();
  return () => {
    stopFillIn();
    session.dispose();
    preview?.destroy();
  };
}
