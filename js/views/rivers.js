import { h, mount } from '../lib/dom.js';
import { RIVERS } from '../data/rivers.js';
import { riverItems, riverQuestion } from '../engine/quizBuilder.js';
import { quizSession } from '../lib/session.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

/** Rivers quiz: name the river, where it ends, or a country it crosses. */
export default function render(root) {
  let kind = 'name';
  let mode = 'mcq';
  const r = RIVERS[Math.floor(Math.random() * RIVERS.length)];
  const fact = { river: r.name, text: r.funFacts[Math.floor(Math.random() * r.funFacts.length)] };
  const longest = [...RIVERS].sort((a, b) => b.lengthKm - a.lengthKm).slice(0, 6);

  const session = quizSession(root, showSetup);
  const build = () => riverItems(kind === 'all' ? ['name', 'mouth', 'country'] : [kind]).map((it) => riverQuestion(it, mode));

  function showSetup() {
    const set = (fn) => (v) => (fn(v), showSetup());
    mount(root, h('div', { class: 'fade-in' },
      pageHead({ emoji: '🌊', color: 'var(--ocean-soft)', title: 'Rivers Quiz', sub: `${RIVERS.length} of the world's great rivers, with a fun fact after every answer.` }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({ id: 'kind', title: 'Question type', value: kind, onChange: set((v) => (kind = v)), options: [
            { value: 'name', label: '🌊 Name the river' },
            { value: 'mouth', label: '🏖️ Where does it end?' },
            { value: 'country', label: '🗺️ Which country does it cross?' },
            { value: 'all', label: '🎲 Mix of all' },
          ] }),
          kind === 'name' ? optionGroup({ id: 'format', title: 'Format', value: mode, onChange: set((v) => (mode = v)),
            options: [{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }] }) : null,
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => session.start({ title: 'Rivers', quizKey: `rivers:${kind}:${mode}`, build }))),
        h('div', { class: 'stack' },
          h('div', { class: 'card soft' },
            h('div', { class: 'fact', style: { marginTop: 0, background: 'var(--surface)' } },
              h('span', { class: 'fact-emoji' }, '🐟'),
              h('span', null, h('b', null, `Did you know? (${fact.river})`), h('br'), fact.text))),
          h('div', { class: 'card soft' },
            h('h3', null, 'Longest rivers in the quiz'),
            h('div', { class: 'bars' }, longest.map((x) => h('div', { class: 'bar-row' },
              h('span', { class: 'bar-label' }, x.name),
              h('div', { class: 'track' }, h('div', { style: { width: `${(x.lengthKm / longest[0].lengthKm) * 100}%`, background: 'linear-gradient(90deg, var(--ocean), hsl(205 80% 60%))' } })),
              h('span', { class: 'tiny' }, `${x.lengthKm.toLocaleString()} km`)))))))));
  }

  showSetup();
  return () => session.dispose();
}
