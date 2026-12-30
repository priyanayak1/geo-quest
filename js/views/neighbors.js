import '../../css/views/neighbors.css';
import { h, mount } from '../lib/dom.js';
import { COUNTRIES, COUNTRY_BY_ID, CONTINENTS, CONTINENT_META, acceptedNames } from '../data/countries.js';
import { countriesForScope } from '../data/packs.js';
import { matchNamingInput } from '../engine/naming.js';
import { createGeoMap } from '../components/geoMap.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { langForCountry } from '../lib/speech.js';
import { flag, optionGroup, pageHead, speakButton, startBar } from '../components/ui.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function borderingPool(scope) {
  return countriesForScope(scope).filter((c) => c.borders?.some((b) => COUNTRY_BY_ID.has(b)));
}

export default function render(root) {
  let scope = 'Europe';
  let size = 8;
  let activeMap = null;

  function stopMap() {
    if (activeMap) {
      activeMap.destroy();
      activeMap = null;
    }
  }

  function showSetup() {
    stopMap();
    const pool = borderingPool(scope);
    const set = (fn) => (v) => (fn(v), showSetup());

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '🤝',
        color: 'var(--ocean-soft)',
        title: 'Borders & Neighbors',
        sub: 'A country lights up on the map. Click (or type) every nation that shares a land border with it!',
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'nb-scope',
            title: 'Region',
            value: scope,
            onChange: set((v) => (scope = v)),
            options: [
              { value: 'World', label: '🌍 Whole world' },
              ...CONTINENTS.filter((c) => borderingPool(c).length >= 2).map((c) => ({
                value: c,
                label: `${CONTINENT_META[c].emoji} ${c}`,
              })),
            ],
          }),
          optionGroup({
            id: 'nb-size',
            title: 'Rounds',
            value: size,
            onChange: set((v) => (size = v)),
            options: [5, 8, 12].map((n) => ({ value: n, label: `${Math.min(n, pool.length)} countries` })),
          }),
          startBar('Start Borders Quiz 🚀', () => startQuiz(pool))))));
  }

  function startQuiz(pool) {
    stopMap();
    const queue = shuffle(pool).slice(0, Math.min(size, pool.length));
    let idx = 0;
    let cleanRounds = 0;

    function renderRound() {
      stopMap();
      if (idx >= queue.length) {
        const pct = Math.round((cleanRounds / Math.max(1, queue.length)) * 100);
        if (pct >= 75) celebrate(0.8);
        mount(root, h('div', { class: 'fade-in' },
          h('div', { class: 'card stack', style: { maxWidth: '560px', marginInline: 'auto', textAlign: 'center', alignItems: 'center' } },
            h('h2', null, `Borders complete! ${pct >= 75 ? '🏆' : '🤝'}`),
            h('p', { class: 'muted' }, `${cleanRounds} of ${queue.length} rounds solved without a mistake.`),
            h('div', { class: 'row center' },
              h('button', { type: 'button', class: 'btn coral', onclick: () => startQuiz(pool) }, 'Play again'),
              h('button', { type: 'button', class: 'btn ghost', onclick: showSetup }, 'Back to setup')))));
        return;
      }

      const target = queue[idx];
      const validNeighbors = target.borders.map((id) => COUNTRY_BY_ID.get(id)).filter(Boolean);
      const validIds = new Set(validNeighbors.map((c) => c.id));
      const found = new Set();
      let mistakes = 0;
      let ended = false;
      const marks = { [target.id]: 'hl' };

      const statusEl = h('p', { class: 'muted', style: { margin: '0 0 8px' }, 'aria-live': 'polite' },
        `Find ${validNeighbors.length} bordering ${validNeighbors.length === 1 ? 'country' : 'countries'}.`);
      const countChip = h('span', { class: 'stat-chip' }, `0 / ${validNeighbors.length}`);
      const chipsEl = h('div', { class: 'nb-chips' });
      const giveUpBtn = h('button', { type: 'button', class: 'btn ghost', onclick: () => finishRound(false) }, 'Give up');
      const nextBtn = h('button', {
        type: 'button',
        class: 'btn coral',
        hidden: true,
        onclick: () => { idx++; renderRound(); },
      }, idx + 1 >= queue.length ? 'Finish →' : 'Next →');

      const inputEl = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: 'Or type a neighbor…',
        'aria-label': 'Type a bordering country name',
      });

      function renderChips() {
        const nodes = validNeighbors.map((c) => {
          if (found.has(c.id)) return h('span', { class: 'nb-chip ok' }, `${c.name} ✓`);
          if (ended) return h('span', { class: 'nb-chip miss' }, `${c.name} ×`);
          return h('span', { class: 'nb-chip' }, '• • •');
        });
        chipsEl.replaceChildren(...nodes);
      }

      function finishRound(won) {
        if (ended) return;
        ended = true;
        inputEl.disabled = true;
        giveUpBtn.hidden = true;
        nextBtn.hidden = false;
        if (won && mistakes === 0) cleanRounds++;
        store.recordAnswer(`neighbors:${target.id}`, won ? (mistakes === 0 ? 5 : 3) : 0);
        for (const c of validNeighbors) {
          if (!found.has(c.id)) marks[c.id] = 'reveal';
        }
        activeMap.update({ marks: { ...marks } });
        statusEl.textContent = won
          ? (mistakes === 0 ? `Clean sweep! All ${validNeighbors.length} neighbors found.` : `Found all ${validNeighbors.length} neighbors (${mistakes} wrong ${mistakes === 1 ? 'try' : 'tries'}).`)
          : `Found ${found.size} of ${validNeighbors.length}. Missed neighbors are shown in amber.`;
        renderChips();
      }

      function handlePick(id) {
        if (ended || id === target.id || found.has(id)) return;
        if (validIds.has(id)) {
          found.add(id);
          marks[id] = 'ok';
          sfx.correct();
          activeMap.update({ marks: { ...marks } });
          countChip.textContent = `${found.size} / ${validNeighbors.length}`;
          statusEl.textContent = `✓ ${COUNTRY_BY_ID.get(id)?.name ?? id}`;
          renderChips();
          if (found.size === validNeighbors.length) finishRound(true);
        } else {
          mistakes++;
          sfx.wrong();
          marks[id] = 'miss';
          activeMap.update({ marks: { ...marks } });
          statusEl.textContent = `${COUNTRY_BY_ID.get(id)?.name ?? id} does not share a land border with ${target.name}.`;
        }
      }

      const neighborPool = COUNTRIES.map((c) => ({ id: c.id, name: c.name, accepted: acceptedNames(c) }));
      const typeForm = h('form', {
        class: 'nb-type',
        onsubmit: (e) => {
          e.preventDefault();
          if (ended) return;
          const m = matchNamingInput(inputEl.value, neighborPool, { useFuzzy: true, allPool: neighborPool });
          if (m) {
            inputEl.value = '';
            handlePick(m.item.id);
          } else if (inputEl.value.trim()) {
            sfx.wrong();
          }
        },
      }, inputEl, h('button', { type: 'submit', class: 'btn ghost' }, 'Check'));

      activeMap = createGeoMap({
        map: 'world',
        fitIds: [target.id, ...validNeighbors.map((c) => c.id)],
        marks,
        colorful: false,
        onPick: handlePick,
        label: `Neighbors of ${target.name}`,
      });

      mount(root, h('div', { class: 'fade-in' },
        h('div', { class: 'nb-head' },
          h('button', { type: 'button', class: 'btn ghost', onclick: showSetup }, '← Setup'),
          h('h2', null, `Round ${idx + 1} / ${queue.length}`),
          h('div', { class: 'nb-stats' },
            countChip,
            h('span', { class: 'stat-chip' }, `Clean ${cleanRounds}`))),
        h('div', { class: 'card', style: { marginBottom: '12px' } },
          h('div', { class: 'nb-bar' },
            h('div', { class: 'nb-target' },
              flag(target.iso2, true),
              h('div', null,
                h('strong', { style: { fontSize: '1.15rem' } }, target.name),
                h('div', { class: 'tiny' }, `${target.continent} · ${validNeighbors.length} land ${validNeighbors.length === 1 ? 'neighbor' : 'neighbors'}`)),
              speakButton(target.name, { lang: langForCountry(target, 'country') })),
            typeForm,
            giveUpBtn,
            nextBtn),
          statusEl,
          chipsEl),
        h('div', { class: 'card soft' }, activeMap.el)));

      renderChips();
    }

    renderRound();
  }

  showSetup();
  return () => stopMap();
}
