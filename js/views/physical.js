import { h, mount } from '../lib/dom.js';
import { store } from '../store/progress.js';
import { isLearned } from '../engine/srs.js';
import { RIVERS } from '../data/rivers.js';
import { PHYSICAL_PACKS } from '../data/worldFeatures.js';
import { physicalItems, physicalQuestion, riverItems, riverQuestion } from '../engine/quizBuilder.js';
import { quizSession } from '../lib/session.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, sizeAndOrder, startBar } from '../components/ui.js';

const CATEGORIES = [
  { id: 'oceans', label: `🌊 Oceans & Seas (${PHYSICAL_PACKS[0].items.length})` },
  { id: 'rivers', label: `🏞️ Rivers (${RIVERS.length})` },
  { id: 'mountains', label: `🏔️ Mountains (${PHYSICAL_PACKS[1].items.length})` },
  { id: 'deserts', label: `🏜️ Deserts (${PHYSICAL_PACKS[2].items.length})` },
];

/** Physical Geography hub: Oceans/Seas, Rivers (49 with fun facts), Mountain Ranges, and Deserts. */
export default function render(root, ctx = {}) {
  let category = ctx.path === '/rivers' || ctx.params?.get('pack') === 'rivers' ? 'rivers' : 'oceans';
  let mode = 'click';
  let riverKind = 'name';
  let riverMode = 'mcq';
  let preview = null;

  const sampleRiver = RIVERS[Math.floor(Math.random() * RIVERS.length)];
  const riverFact = { river: sampleRiver.name, text: sampleRiver.funFacts[Math.floor(Math.random() * sampleRiver.funFacts.length)] };
  const longest = [...RIVERS].sort((a, b) => b.lengthKm - a.lengthKm).slice(0, 6);

  const stopPreview = () => {
    preview?.destroy();
    preview = null;
  };
  const session = quizSession(root, showSetup);

  function build() {
    if (category === 'rivers') {
      return riverItems(riverKind === 'all' ? ['name', 'mouth', 'country'] : [riverKind]).map((it) => riverQuestion(it, riverMode));
    }
    const pack = physicalItems(category);
    return pack.items.map((item) => physicalQuestion(pack, item, mode));
  }

  function showSetup() {
    stopPreview();
    const set = (fn) => (v) => (fn(v), showSetup());
    const isRivers = category === 'rivers';
    const pack = isRivers ? null : physicalItems(category);

    let rightPanel;
    if (isRivers) {
      rightPanel = h('div', { class: 'stack' },
        h('div', { class: 'card soft' },
          h('div', { class: 'fact', style: { marginTop: 0, background: 'var(--surface)' } },
            h('span', { class: 'fact-emoji' }, '🐟'),
            h('span', null, h('b', null, `Did you know? (${riverFact.river})`), h('br'), riverFact.text))),
        h('div', { class: 'card soft' },
          h('h3', null, 'Longest rivers in the quiz'),
          h('div', { class: 'bars' }, longest.map((x) => h('div', { class: 'bar-row' },
            h('span', { class: 'bar-label' }, x.name),
            h('div', { class: 'track' }, h('div', { style: { width: `${(x.lengthKm / longest[0].lengthKm) * 100}%`, background: 'linear-gradient(90deg, var(--ocean), hsl(205 80% 60%))' } })),
            h('span', { class: 'tiny' }, `${x.lengthKm.toLocaleString()} km`))))));
    } else {
      const learned = pack.items.filter((it) => isLearned(store.state.cards[`phys:${pack.kind}:${it.id}`])).length;
      preview = createGeoMap({
        map: 'world',
        overlays: pack.items,
        overlayKind: pack.kind,
        label: `${pack.title} map preview`,
      });
      rightPanel = h('div', { class: 'card visual-card' },
        preview.el,
        h('p', { class: 'muted map-stats' },
          `${pack.subtitle} · `,
          h('b', null, `${learned}`),
          ' learned'));
    }

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: isRivers ? '🌊' : pack.emoji,
        color: 'var(--ocean-soft)',
        title: 'Physical Geography',
        sub: 'Oceans & seas, 49 great rivers, mountain ranges, and the world’s deserts.',
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'phys-cat',
            title: 'Category',
            value: category,
            onChange: set((v) => (category = v)),
            options: CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
          }),
          isRivers
            ? [
                optionGroup({
                  id: 'river-kind',
                  title: 'Question type',
                  value: riverKind,
                  onChange: set((v) => (riverKind = v)),
                  options: [
                    { value: 'name', label: '🌊 Name the river' },
                    { value: 'mouth', label: '🏖️ Where does it end?' },
                    { value: 'country', label: '🗺️ Which country does it cross?' },
                    { value: 'all', label: '🎲 Mix of all' },
                  ],
                }),
                riverKind === 'name'
                  ? optionGroup({
                      id: 'river-format',
                      title: 'Format',
                      value: riverMode,
                      onChange: set((v) => (riverMode = v)),
                      options: [
                        { value: 'mcq', label: '🔘 Multiple choice' },
                        { value: 'type', label: '⌨️ Type it (typos OK)' },
                      ],
                    })
                  : null,
              ]
            : optionGroup({
                id: 'phys-mode',
                title: 'Format',
                value: mode,
                onChange: set((v) => (mode = v)),
                options: [
                  { value: 'click', label: '📍 Pinpoint on map' },
                  { value: 'mcq', label: '🔘 Multiple choice' },
                  { value: 'type', label: '⌨️ Type it (typos OK)' },
                ],
              }),
          sizeAndOrder(showSetup),
          startBar('Start quiz 🚀', () => {
            stopPreview();
            const title = isRivers ? 'Rivers' : pack.title;
            const quizKey = isRivers ? `rivers:${riverKind}:${riverMode}` : `phys:${pack.kind}:${mode}`;
            session.start({ title, quizKey, build });
          })),
        rightPanel)));
  }

  showSetup();
  return () => {
    stopPreview();
    session.dispose();
  };
}
