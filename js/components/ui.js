import 'flag-icons/css/flag-icons.min.css';
import { h } from '../lib/dom.js';
import { canSpeak, langLabel, speak } from '../lib/speech.js';
import { store } from '../store/progress.js';

/** Tap-to-pronounce speaker button (browser speech synthesis, regional accents). */
export function speakButton(text, { lang, label, size = 'md', className = '' } = {}) {
  if (!canSpeak() || !text || !String(text).trim()) return null;
  const accent = langLabel(lang);
  const btn = h(
    'button',
    {
      type: 'button',
      class: `speak-btn ${size} ${className}`.trim(),
      'aria-label': `Pronounce ${text}${accent ? ` (${accent})` : ''}`,
      title: `Hear pronunciation: ${text}${accent ? ` · ${accent}` : ''}`,
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('speaking');
        speak(text, { lang, onEnd: () => btn.classList.remove('speaking') });
      },
    },
    h('span', { 'aria-hidden': 'true' }, '🔊'),
    label ? h('span', null, label) : null,
  );
  return btn;
}

/** Inline flag (or big flag card with `big`). */
export function flag(iso2, big = false) {
  return big
    ? h('div', { class: `fi fi-${iso2} flag-big`, role: 'img', 'aria-label': 'Flag to identify' })
    : h('span', { class: `fi fi-${iso2}` });
}

/**
 * A labelled group of radio chips. On phones the chips scroll sideways in one row.
 * @param {{ id: string, title: string, options: { value: any, label: any }[], value: any, onChange: (v:any)=>void }} o
 */
export function optionGroup({ id, title, options, value, onChange }) {
  const chips = options.map((o) => {
    const on = o.value === value;
    return h(
      'button',
      {
        type: 'button',
        role: 'radio',
        'aria-checked': on ? 'true' : 'false',
        id: `${id}-${String(o.value).replace(/\s+/g, '-').toLowerCase()}`,
        class: `chip ${on ? 'on' : ''}`,
        onclick: () => onChange(o.value),
      },
      o.label,
    );
  });
  const row = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': title }, chips);
  // On phones the row scrolls sideways: keep the selected chip in view after re-renders.
  requestAnimationFrame(() => {
    const on = row.querySelector('.chip.on');
    if (on && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2);
  });
  return h('div', { class: 'setup-group' }, h('h4', null, title), row);
}

export function pageHead({ emoji, color, title, sub }) {
  return h(
    'div',
    { class: 'page-head' },
    h('div', { class: 'page-emoji', style: { background: color } }, emoji),
    h('div', null, h('h1', null, title), h('p', null, sub)),
  );
}

/** Sticky "Start" bar used on setup screens (pinned to the bottom on phones). */
export function startBar(label, onClick, extra) {
  return h('div', { class: 'start-bar' }, extra ?? null, h('button', { id: 'start-quiz', class: 'btn coral big', onclick: onClick }, label));
}

export const SIZE_OPTIONS = [
  { value: 10, label: '10' },
  { value: 15, label: '15' },
  { value: 20, label: '20' },
  { value: 40, label: '40' },
  { value: 9999, label: 'All' },
];

export const ORDER_OPTIONS = [
  { value: 'smart', label: '🧠 Smart review' },
  { value: 'random', label: '🎲 Random' },
];

/** Shared "Questions" + "Order" groups bound to the persisted settings. */
export function sizeAndOrder(rerender) {
  const s = store.state.settings;
  return [
    optionGroup({ id: 'size', title: 'Questions', value: s.sessionSize, options: SIZE_OPTIONS, onChange: (v) => (store.updateSettings({ sessionSize: v }), rerender()) }),
    optionGroup({ id: 'order', title: 'Order', value: s.order, options: ORDER_OPTIONS, onChange: (v) => (store.updateSettings({ order: v }), rerender()) }),
  ];
}
