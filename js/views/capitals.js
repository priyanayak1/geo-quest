import { h, mount } from '../lib/dom.js';
import { CONTINENTS, CONTINENT_META, countriesIn } from '../data/countries.js';
import { capitalQuestion } from '../engine/quizBuilder.js';
import { isLearned, isMastered } from '../engine/srs.js';
import { store } from '../store/progress.js';
import { quizSession } from '../lib/session.js';
import { createGlobe } from '../components/globe.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

/** Capitals quiz: whole world or one continent, multiple choice or typed, either direction. */
export default function render(root) {
  let scope = 'World';
  let mode = 'mcq';
  let dir = 'country-to-capital';
  let globe = null;

  const session = quizSession(root, showSetup);
  const build = () => countriesIn(scope).map((c) => capitalQuestion(c, dir, mode));

  function showSetup() {
    globe?.destroy();
    const list = countriesIn(scope);
    const cards = store.state.cards;
    const prefix = dir === 'country-to-capital' ? 'capital:' : 'capitalrev:';
    const mastered = list.filter((c) => isMastered(cards[prefix + c.id])).length;
    const learned = list.filter((c) => isLearned(cards[prefix + c.id])).length;
    const due = list.filter((c) => cards[prefix + c.id] && cards[prefix + c.id].due <= Date.now()).length;
    globe = createGlobe({ autoRotate: true, maxSize: 300, focusId: scope === 'World' ? undefined : list[Math.floor(list.length / 2)]?.id });

    mount(root, h('div', { class: 'fade-in' },
      pageHead({ emoji: '🏛️', color: 'var(--sun-soft)', title: 'Capitals Quiz', sub: 'Learn every capital city, for the whole world or one continent at a time.' }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({ id: 'scope', title: 'Region', value: scope, onChange: (v) => ((scope = v), showSetup()),
            options: [{ value: 'World', label: '🌍 World' }, ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` }))] }),
          optionGroup({ id: 'format', title: 'Format', value: mode, onChange: (v) => ((mode = v), showSetup()),
            options: [{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }] }),
          optionGroup({ id: 'direction', title: 'Direction', value: dir, onChange: (v) => ((dir = v), showSetup()),
            options: [{ value: 'country-to-capital', label: 'Country → Capital' }, { value: 'capital-to-country', label: 'Capital → Country' }] }),
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => (globe?.destroy(), (globe = null), session.start({ title: `${scope} capitals`, quizKey: `capitals:${scope}:${dir}:${mode}`, build })))),
        h('div', { class: 'card soft setup-preview' },
          h('div', { class: 'globe-box' }, globe.el),
          h('h3', { style: { marginTop: '12px' } }, `${list.length} capitals in ${scope}`),
          h('p', { class: 'muted', style: { margin: 0 } }, `✅ ${learned} learned · ⭐ ${mastered} mastered · ⏰ ${due} due for review`)))));
  }

  showSetup();
  return () => {
    session.dispose();
    globe?.destroy();
  };
}
