import { h, mount } from '../lib/dom.js';
import { CONTINENTS, CONTINENT_META } from '../data/countries.js';
import { PACK_OPTIONS, countriesForScope, scopeLabel } from '../data/packs.js';
import { flagQuestion } from '../engine/quizBuilder.js';
import { isMastered } from '../engine/srs.js';
import { store } from '../store/progress.js';
import { quizSession } from '../lib/session.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

/** Flags quiz + "flag collection" that lights up as flags are mastered. */
export default function render(root) {
  let scope = 'World';
  let dir = 'flag-to-country';
  let mode = 'mcq';

  const session = quizSession(root, showSetup);

  function showSetup() {
    const list = countriesForScope(scope);
    const label = scopeLabel(scope);
    const cards = store.state.cards;
    const prefix = dir === 'flag-to-country' ? 'flag:' : 'flagrev:';
    const build = () => list.map((c) => flagQuestion(c, dir, mode));
    const set = (fn) => (v) => (fn(v), showSetup());

    mount(root, h('div', { class: 'fade-in' },
      pageHead({ emoji: '🚩', color: 'var(--coral-soft)', title: 'Flags Quiz', sub: 'Recognise every flag in the world. Stripes, stars and all.' }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({ id: 'scope', title: 'Region', value: scope, onChange: set((v) => (scope = v)),
            options: [{ value: 'World', label: '🌍 World' }, ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` }))] }),
          optionGroup({ id: 'pack', title: 'Themed packs', value: scope, onChange: set((v) => (scope = v)),
            options: PACK_OPTIONS }),
          optionGroup({ id: 'direction', title: 'Question type', value: dir, onChange: set((v) => (dir = v)),
            options: [{ value: 'flag-to-country', label: '🚩 Flag → Country' }, { value: 'country-to-flag', label: '🌍 Country → Pick the flag' }] }),
          dir === 'flag-to-country' ? optionGroup({ id: 'format', title: 'Format', value: mode, onChange: set((v) => (mode = v)),
            options: [{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }] }) : null,
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => session.start({ title: `${label} flags`, quizKey: `flags:${scope}:${dir}:${mode}`, build }))),
        h('div', { class: 'card soft' },
          h('h3', null, `Your flag collection (${label})`),
          h('p', { class: 'tiny', style: { marginTop: '-4px' } }, 'Flags light up as you master them.'),
          h('div', { class: 'flag-collection' }, list.map((c) => {
            const card = cards[prefix + c.id];
            const m = isMastered(card);
            return h('span', { title: m ? c.name : '???', class: `fi fi-${c.iso2} ${m ? 'mastered' : card ? 'seen' : ''}` });
          }))))));
  }

  showSetup();
  return () => session.dispose();
}
