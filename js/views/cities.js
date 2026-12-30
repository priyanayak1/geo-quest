import { h, mount } from '../lib/dom.js';
import { store } from '../store/progress.js';
import { isLearned } from '../engine/srs.js';
import { CITY_SCOPES, WORLD_CITIES } from '../data/worldFeatures.js';
import { cityItems, cityQuestion } from '../engine/quizBuilder.js';
import { quizSession } from '../lib/session.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

/** World Cities quiz: pinpoint 35 major cities on the map, or identify them via MCQ / typing. */
export default function render(root) {
  let scopeId = 'All';
  let mode = 'click';
  let showFlag = true;
  let preview = null;

  const stopPreview = () => {
    preview?.destroy();
    preview = null;
  };
  const session = quizSession(root, showSetup);

  function build() {
    const pool = cityItems(scopeId);
    const scopeObj = CITY_SCOPES.find((s) => s.id === scopeId);
    return pool.map((city) => cityQuestion(city, pool, mode, { showFlag, box: scopeObj?.box ?? null }));
  }

  function showSetup() {
    stopPreview();
    const set = (fn) => (v) => (fn(v), showSetup());
    const pool = cityItems(scopeId);
    const scopeObj = CITY_SCOPES.find((s) => s.id === scopeId);
    const learned = pool.filter((c) => isLearned(store.state.cards[`city:${c.id}`])).length;

    preview = createGeoMap({
      map: 'world',
      box: scopeObj?.box ?? null,
      overlays: pool,
      overlayKind: 'city',
      label: `Major cities preview: ${scopeObj?.label ?? 'World'}`,
    });

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '🏙️',
        color: 'var(--ocean-soft)',
        title: 'World Cities',
        sub: `${WORLD_CITIES.length} major global cities from Tokyo and Cairo to San Juan and New York.`,
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'city-scope',
            title: 'Region',
            value: scopeId,
            onChange: set((v) => (scopeId = v)),
            options: CITY_SCOPES.map((s) => ({ value: s.id, label: `${s.label} (${cityItems(s.id).length})` })),
          }),
          optionGroup({
            id: 'city-mode',
            title: 'Format',
            value: mode,
            onChange: set((v) => (mode = v)),
            options: [
              { value: 'click', label: '📍 Pinpoint on map' },
              { value: 'mcq', label: '🔘 Multiple choice' },
              { value: 'type', label: '⌨️ Type it (typos OK)' },
            ],
          }),
          mode === 'click'
            ? optionGroup({
                id: 'city-flag',
                title: 'Country flag hint',
                value: showFlag ? 'yes' : 'no',
                onChange: set((v) => (showFlag = v === 'yes')),
                options: [
                  { value: 'yes', label: '🏳️ Show flag' },
                  { value: 'no', label: '🙈 Hide flag' },
                ],
              })
            : null,
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => {
            stopPreview();
            session.start({ title: `World Cities · ${scopeId === 'All' ? 'All' : scopeId}`, quizKey: `cities:${scopeId}:${mode}`, build });
          })),
        h('div', { class: 'card visual-card' },
          preview.el,
          h('p', { class: 'muted map-stats' },
            `${pool.length} cities in this set · `,
            h('b', null, `${learned}`),
            ` learned`)))));
  }

  showSetup();
  return () => {
    stopPreview();
    session.dispose();
  };
}
