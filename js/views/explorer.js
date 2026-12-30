import '../../css/views/explorer.css';
import { h, mount } from '../lib/dom.js';
import { COUNTRIES, COUNTRY_BY_ID, CONTINENTS, CONTINENT_META, acceptedNames } from '../data/countries.js';
import { FUN_FACTS } from '../data/funFacts.js';
import { countriesForScope } from '../data/packs.js';
import { normalize } from '../engine/fuzzy.js';
import { formatArea } from '../engine/geoMath.js';
import { createGeoMap } from '../components/geoMap.js';
import { langForCountry } from '../lib/speech.js';
import { flag, optionGroup, pageHead, speakButton } from '../components/ui.js';

export default function render(root) {
  let continent = 'World';
  let selectedId = 'JPN';
  let map = null;

  function searchMatches(query) {
    const q = normalize(query);
    if (!q) return [];
    const scored = [];
    for (const c of COUNTRIES) {
      const names = [...acceptedNames(c), ...(c.capitals ?? [])];
      let best = 99;
      for (const n of names) {
        const norm = normalize(n);
        if (norm === q) best = Math.min(best, 0);
        else if (norm.startsWith(q)) best = Math.min(best, 1);
        else if (norm.includes(q)) best = Math.min(best, 2);
      }
      if (best < 99) scored.push({ c, best });
    }
    scored.sort((a, b) => a.best - b.best || a.c.name.localeCompare(b.c.name));
    return scored.slice(0, 8).map((x) => x.c);
  }

  function renderView() {
    const pool = countriesForScope(continent);
    const poolIds = new Set(pool.map((c) => c.id));
    if (!poolIds.has(selectedId)) selectedId = pool[0]?.id ?? 'FRA';

    const detailEl = h('aside', { class: 'card stack' });
    const resultsEl = h('div', { class: 'exp-results', hidden: true });
    const searchEl = h('input', {
      type: 'search',
      placeholder: 'Search country or capital…',
      'aria-label': 'Search country or capital',
      autocomplete: 'off',
    });

    function marksFor(id) {
      const c = COUNTRY_BY_ID.get(id);
      const m = { [id]: 'hl' };
      for (const b of c?.borders ?? []) {
        if (poolIds.has(b)) m[b] = 'ok';
      }
      return m;
    }

    function selectCountry(id, focus = false) {
      const c = COUNTRY_BY_ID.get(id);
      if (!c) return;
      selectedId = id;
      map?.update({
        marks: marksFor(id),
        focusId: focus ? id : undefined,
      });
      const neighbors = (c.borders ?? []).map((b) => COUNTRY_BY_ID.get(b)).filter(Boolean);
      const fact = FUN_FACTS[c.id];
      const langs = (c.languages ?? []).join(', ') || '—';

      detailEl.replaceChildren(
        h('div', { class: 'exp-head' },
          flag(c.iso2, true),
          h('div', { class: 'grow' },
            h('h2', null, c.name),
            h('div', { class: 'tiny' }, `${c.continent} · ${c.subregion || c.continent}`)),
          speakButton(c.name, { lang: langForCountry(c, 'country') })),
        h('div', { class: 'exp-facts' },
          h('div', { class: 'exp-fact' },
            h('div', { class: 'exp-fact-label' }, c.capitals.length > 1 ? 'Capitals' : 'Capital'),
            h('div', { class: 'exp-fact-val' }, c.capitals.join(' · ') || '—')),
          h('div', { class: 'exp-fact' },
            h('div', { class: 'exp-fact-label' }, 'Area'),
            h('div', { class: 'exp-fact-val' }, formatArea(c.area))),
          h('div', { class: 'exp-fact' },
            h('div', { class: 'exp-fact-label' }, 'Languages'),
            h('div', { class: 'exp-fact-val' }, langs)),
          h('div', { class: 'exp-fact' },
            h('div', { class: 'exp-fact-label' }, 'Landlocked'),
            h('div', { class: 'exp-fact-val' }, c.landlocked ? 'Yes' : 'No'))),
        h('div', null,
          h('div', { class: 'exp-fact-label', style: { marginBottom: '6px' } }, `Neighbors (${neighbors.length})`),
          neighbors.length
            ? h('div', { class: 'exp-chips' }, neighbors.map((n) =>
                h('button', {
                  type: 'button',
                  class: 'exp-chip',
                  onclick: () => {
                    if (!poolIds.has(n.id)) continent = 'World';
                    selectCountry(n.id, true);
                  },
                }, n.name)))
            : h('span', { class: 'tiny' }, 'Island or no land borders')),
        fact ? h('div', { class: 'exp-funfact' }, h('strong', null, 'Fun fact: '), fact) : null,
        h('div', { class: 'row' },
          h('a', { class: 'btn coral', href: '#/capitals' }, 'Practice capitals →'),
          h('a', { class: 'btn ghost', href: '#/map' }, 'Map quiz')));
    }

    searchEl.addEventListener('input', () => {
      const hits = searchMatches(searchEl.value);
      if (!hits.length) {
        resultsEl.hidden = true;
        return;
      }
      resultsEl.replaceChildren(...hits.map((c) =>
        h('button', {
          type: 'button',
          class: 'exp-res-item',
          onclick: () => {
            searchEl.value = '';
            resultsEl.hidden = true;
            if (!poolIds.has(c.id)) {
              continent = 'World';
              selectedId = c.id;
              renderView();
              return;
            }
            selectCountry(c.id, true);
          },
        }, h('span', null, c.name), h('span', { class: 'tiny' }, c.capitals[0] ?? ''))));
      resultsEl.hidden = false;
    });

    const opts = {
      map: 'world',
      continent,
      clickable: continent === 'World' ? undefined : poolIds,
      marks: marksFor(selectedId),
      onPick: (id) => selectCountry(id, false),
      label: 'Atlas Explorer world map',
    };
    if (map) map.update(opts);
    else map = createGeoMap(opts);

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '🔎',
        color: 'var(--sun-soft, var(--ocean-soft))',
        title: 'Atlas Explorer',
        sub: 'Tap any country on the map or search to inspect flags, capitals, neighbors, and fun facts.',
      }),
      h('div', { class: 'card', style: { marginBottom: '12px' } },
        h('div', { class: 'exp-top' },
          h('div', { class: 'exp-search-wrap' }, searchEl, resultsEl)),
        h('div', { style: { overflow: 'hidden' } },
          optionGroup({
            id: 'exp-continent',
            title: 'Region',
            value: continent,
            onChange: (v) => { continent = v; renderView(); },
            options: [
              { value: 'World', label: '🌍 Whole world' },
              ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` })),
            ],
          }))),
      h('div', { class: 'exp-layout' },
        h('div', { class: 'card soft' }, map.el),
        detailEl)));

    selectCountry(selectedId, false);
  }

  renderView();
  return () => {
    map?.destroy();
    map = null;
  };
}
