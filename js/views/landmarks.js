import { h, mount } from '../lib/dom.js';
import { store } from '../store/progress.js';
import { isLearned } from '../engine/srs.js';
import { WORLD_LANDMARKS } from '../data/worldFeatures.js';
import { landmarkItems, landmarkQuestion } from '../engine/quizBuilder.js';
import { quizSession } from '../lib/session.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

/** Landmarks & Wonders quiz: pinpoint 26 iconic landmarks on the map or name their country. */
export default function render(root) {
  let setFilter = 'all';
  let mode = 'click';
  let showClues = true;
  let preview = null;

  const stopPreview = () => {
    preview?.destroy();
    preview = null;
  };
  const session = quizSession(root, showSetup);

  function build() {
    const pool = landmarkItems(setFilter);
    return pool.map((landmark) => landmarkQuestion(landmark, pool, mode, { showClues }));
  }

  function showSetup() {
    stopPreview();
    const set = (fn) => (v) => (fn(v), showSetup());
    const pool = landmarkItems(setFilter);
    const wondersCount = landmarkItems('wonders').length;
    const learned = pool.filter((l) => isLearned(store.state.cards[`landmark:${l.id}`])).length;

    preview = createGeoMap({
      map: 'world',
      overlays: pool,
      overlayKind: 'landmark',
      label: setFilter === 'wonders' ? 'World Wonders map preview' : 'World Landmarks map preview',
    });

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '🗿',
        color: 'var(--coral-soft)',
        title: 'Landmarks & Wonders',
        sub: 'Includes the 7 New Wonders, Great Pyramid of Giza, Angkor Wat, El Morro (Puerto Rico), and more.',
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'lm-set',
            title: 'Landmark set',
            value: setFilter,
            onChange: set((v) => (setFilter = v)),
            options: [
              { value: 'all', label: `🗿 All landmarks (${WORLD_LANDMARKS.length})` },
              { value: 'wonders', label: `✨ World Wonders (${wondersCount})` },
            ],
          }),
          optionGroup({
            id: 'lm-mode',
            title: 'Format',
            value: mode,
            onChange: set((v) => (mode = v)),
            options: [
              { value: 'click', label: '📍 Pinpoint on map' },
              { value: 'mcq', label: '🔘 Which country?' },
              { value: 'type', label: '⌨️ Type the country' },
            ],
          }),
          optionGroup({
            id: 'lm-clues',
            title: 'Historical clue',
            value: showClues ? 'yes' : 'no',
            onChange: set((v) => (showClues = v === 'yes')),
            options: [
              { value: 'yes', label: '💡 Show clue' },
              { value: 'no', label: '🙈 Hide clue' },
            ],
          }),
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => {
            stopPreview();
            session.start({
              title: setFilter === 'wonders' ? 'World Wonders' : 'Landmarks & Wonders',
              quizKey: `landmarks:${setFilter}:${mode}`,
              build,
            });
          })),
        h('div', { class: 'card visual-card' },
          preview.el,
          h('p', { class: 'muted map-stats' },
            `${pool.length} landmarks in this set · `,
            h('b', null, `${learned}`),
            ' learned')))));
  }

  showSetup();
  return () => {
    stopPreview();
    session.dispose();
  };
}
