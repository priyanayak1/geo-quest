import '../../css/views/hop.css';
import { COUNTRY_BY_ID } from '../data/countries.js';
import { hopMaxGuesses, hopQuality, hopScore, hopSolved, makeHop, matchCountry } from '../engine/games.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { h, mount, scope, focusIfDesktop } from '../lib/dom.js';
import { langForCountry } from '../lib/speech.js';
import { createGeoMap } from '../components/geoMap.js';
import { optionGroup, pageHead, speakButton } from '../components/ui.js';

/**
 * Country Hop: travel over land from one country to another, naming the
 * countries in between with as few guesses as possible.
 *
 * @typedef {'easy'|'medium'|'hard'} HopLevel
 * @typedef {'perfect'|'near'|'off'} HopQuality
 */

/** @type {Record<HopQuality, string>} */
const Q_COLOR = { perfect: 'var(--good)', near: 'var(--sun)', off: 'var(--bad)' };
/** @type {Record<HopQuality, string>} */
const Q_LABEL = { perfect: 'On a shortest route', near: 'Close', off: 'Off track' };
const Q_EMOJI = { perfect: ' ✅', near: ' 🤏', off: ' ❌' };
const ROUTE_FILL = 'color-mix(in srgb, var(--ocean) 30%, var(--surface))';

const LEVELS = [
  { value: 'easy', label: '🟢 Easy (1–2 between)' },
  { value: 'medium', label: '🟡 Medium (3)' },
  { value: 'hard', label: '🔴 Hard (4–5)' },
];

const nameOf = (id) => COUNTRY_BY_ID.get(id).name;

/**
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export default function render(root) {
  const sc = scope();

  /** @type {HopLevel} */
  let level = 'easy';
  let puzzle = makeHop('easy');
  /** @type {string[]} */
  let guesses = [];
  /** @type {string|null} */
  let msg = null;
  /** @type {'play'|'won'|'lost'} */
  let state = 'play';
  /** @type {string[]|null} */
  let userPath = null;

  const minBetween = () => puzzle.distance - 1;

  // ---------- persistent elements ----------
  const map = createGeoMap({ map: 'world', label: 'Country Hop map', ...mapOpts() });
  const legend = h('div', { class: 'legend hop-legend' });
  const visualCard = h('div', { class: 'card visual-card hop-map' }, map.el, legend);

  const route = h('div', { class: 'hop-route' });

  const input = h('input', {
    id: 'hop-input',
    class: 'type-input',
    type: 'text',
    placeholder: 'Type a country…',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'go',
    'aria-label': 'Country to travel through',
  });
  const form = h('form', { class: 'type-box hop-form', onsubmit: (e) => (e.preventDefault(), submit()) },
    input,
    h('button', { id: 'hop-submit', class: 'btn ocean', type: 'submit' }, 'Go'));
  const guessInfo = h('p', { class: 'tiny hop-info' });
  const msgBox = h('div', { class: 'hop-msg', 'aria-live': 'polite' });
  const playSection = h('div', { class: 'hop-play' },
    h('div', { class: 'question-text hop-question' }, 'Which country would you travel through?'),
    form,
    guessInfo,
    msgBox,
    h('div', { class: 'row hop-actions' },
      h('button', { id: 'hop-giveup', class: 'btn ghost small', type: 'button', onclick: giveUp }, '🏳️ Show me the route'),
      h('button', { id: 'hop-new', class: 'btn ghost small', type: 'button', onclick: () => newPuzzle() }, '🔀 New puzzle')));
  const resultSection = h('div', { class: 'hop-result' });
  const chain = h('div', { class: 'chain hop-chain' });
  const levelBox = h('div', { class: 'hop-level' });

  const card = h('div', { class: 'card hop-card' }, route, playSection, resultSection, chain, levelBox);

  mount(root, h('div', { class: 'fade-in hop-page' },
    pageHead({ emoji: '🧭', color: 'var(--ocean-soft)', title: 'Country Hop', sub: 'Travel over land from one country to another. Name the countries in between, using as few as possible!' }),
    h('div', { class: 'hop-layout' }, visualCard, card)));

  // ---------- logic ----------
  function newPuzzle(l = level) {
    puzzle = makeHop(l);
    guesses = [];
    msg = null;
    state = 'play';
    userPath = null;
    input.value = '';
    renderAll();
    sc.timeout(() => focusIfDesktop(input), 50);
  }

  function bad(text) {
    sfx.wrong();
    msg = text;
    renderPlay();
    form.classList.remove('shake');
    void form.offsetWidth; // restart the animation
    form.classList.add('shake');
    sc.timeout(() => form.classList.remove('shake'), 400);
  }

  function submit() {
    const val = input.value;
    if (state !== 'play' || !val.trim()) return;
    const c = matchCountry(val);
    if (!c) return bad(`“${val}” isn’t a country we know.`);
    if (c.id === puzzle.start || c.id === puzzle.end) {
      return bad(`${c.name} is the ${c.id === puzzle.start ? 'start' : 'destination'}. Name the countries in between!`);
    }
    if (guesses.includes(c.id)) return bad(`You already named ${c.name}.`);

    guesses = [...guesses, c.id];
    input.value = '';
    const q = hopQuality(puzzle, c.id);
    msg = `${c.name}: ${Q_LABEL[q]}${Q_EMOJI[q]}`;
    if (q === 'off') sfx.wrong();
    else sfx.correct();

    const path = hopSolved(puzzle, guesses);
    if (path) {
      userPath = path;
      state = 'won';
      store.finishSession(`hop:${level}`, hopScore(puzzle, guesses.length));
      if (guesses.length === minBetween()) {
        sfx.big();
        celebrate(1.2);
      }
    } else if (guesses.length >= hopMaxGuesses(puzzle)) {
      state = 'lost';
      sfx.wrong();
    }
    renderAll();
    if (state !== 'play') input.blur(); // closes the phone keyboard so the result is visible
  }

  function giveUp() {
    state = 'lost';
    input.blur();
    renderAll();
  }

  // ---------- rendering ----------
  function mapOpts() {
    const fills = {};
    const labels = [];
    fills[puzzle.start] = 'var(--ocean)';
    fills[puzzle.end] = 'var(--grape)';
    labels.push({ id: puzzle.start, text: `🚩 ${nameOf(puzzle.start)}`, tone: 'start' });
    labels.push({ id: puzzle.end, text: `🏁 ${nameOf(puzzle.end)}`, tone: 'end' });
    if (state !== 'play') {
      for (const id of puzzle.optimal.slice(1, -1)) {
        if (!guesses.includes(id)) {
          fills[id] = ROUTE_FILL;
          labels.push({ id, text: nameOf(id), tone: 'plain' });
        }
      }
    }
    for (const id of guesses) {
      const col = Q_COLOR[hopQuality(puzzle, id)];
      fills[id] = userPath && !userPath.includes(id) ? `color-mix(in srgb, ${col} 45%, var(--land))` : col;
      labels.push({ id, text: nameOf(id), tone: 'plain' });
    }
    const fitIds = Array.from(new Set([puzzle.start, puzzle.end, ...puzzle.optimal]));
    return { fills, marks: {}, labels, fitIds };
  }

  function renderLegend() {
    const item = (bg, text) => h('span', null, h('i', { style: { background: bg } }), text);
    mount(legend,
      item('var(--ocean)', 'Start'),
      item('var(--grape)', 'Destination'),
      item('var(--good)', 'On a shortest route'),
      item('var(--sun)', 'Close'),
      item('var(--bad)', 'Off track'),
      state !== 'play' ? item(ROUTE_FILL, 'Shortest route') : null);
  }

  function renderRoute() {
    const start = COUNTRY_BY_ID.get(puzzle.start);
    const end = COUNTRY_BY_ID.get(puzzle.end);
    const n = minBetween();
    const between = `${n} ${n === 1 ? 'country' : 'countries'} in between`;
    mount(route,
      h('span', { class: 'hop-end start', id: 'hop-start' },
        h('span', { class: 'hop-end-name' }, `🚩 ${start.name}`),
        speakButton(start.name, { lang: langForCountry(start, 'country'), size: 'sm' })),
      h('span', { class: 'hop-arrow' },
        h('span', { class: 'arr', 'aria-hidden': 'true' }),
        h('span', null, between),
        h('span', { class: 'arr', 'aria-hidden': 'true' })),
      h('span', { class: 'hop-end end', id: 'hop-end' },
        h('span', { class: 'hop-end-name' }, `🏁 ${end.name}`),
        speakButton(end.name, { lang: langForCountry(end, 'country'), size: 'sm' })));
  }

  function renderPlay() {
    playSection.hidden = state !== 'play';
    guessInfo.textContent = `Guesses: ${guesses.length} / ${hopMaxGuesses(puzzle)} · Perfect = ${minBetween()}. Typos are OK, and you can name them in any order.`;
    mount(msgBox, msg ? h('div', { class: 'feedback close fade-in' }, msg) : null);
  }

  function renderResult() {
    resultSection.hidden = state === 'play';
    if (state === 'play') {
      resultSection.replaceChildren();
      return;
    }
    const n = minBetween();
    const perfect = guesses.length === n;
    const optimalNames = puzzle.optimal.map(nameOf);
    mount(resultSection,
      h('div', { class: 'fade-in' },
        state === 'won'
          ? h('div', { class: `feedback ${perfect ? 'good' : 'close'}` },
            h('span', { class: 'big' }, perfect ? '🏆 Perfect route!' : '✅ You made it!'),
            'Your route: ', h('b', null, userPath.map(nameOf).join(' → ')),
            h('br'), 'Score: ', h('b', null, hopScore(puzzle, guesses.length)), ' / 100',
            guesses.length > n ? [h('br'), `You used ${guesses.length} guesses. The shortest needs only ${n}.`] : null)
          : h('div', { class: 'feedback bad' }, h('span', { class: 'big' }, '🗺️ Here’s the shortest route'), 'No worries, now you know it!'),
        state === 'lost' || guesses.length > n
          ? h('div', { class: 'fact' }, h('span', { class: 'fact-emoji' }, '🧭'),
            h('span', null, 'Shortest route: ', h('b', null, optimalNames.join(' → ')), ` (${n} in between). Other routes of the same length may exist too.`))
          : null,
        h('div', { class: 'row hop-actions' },
          h('button', { id: 'hop-next', class: 'btn coral', type: 'button', onclick: () => newPuzzle() }, 'Next puzzle →'))));
  }

  function renderChain() {
    chain.hidden = guesses.length === 0;
    mount(chain, guesses.map((id) => h('span', {
      class: 'chain-item',
      style: { background: `color-mix(in srgb, ${Q_COLOR[hopQuality(puzzle, id)]} 22%, var(--surface))` },
    }, nameOf(id))));
  }

  function renderLevel() {
    const best = store.state.best[`hop:${level}`];
    mount(levelBox,
      optionGroup({
        id: 'hop-level',
        title: 'Difficulty',
        value: level,
        options: LEVELS,
        onChange: (l) => {
          level = l;
          newPuzzle(l);
        },
      }),
      best !== undefined ? h('p', { class: 'tiny' }, `🏆 Best on ${level}: ${best}`) : null);
  }

  function renderAll() {
    map.update(mapOpts());
    renderLegend();
    renderRoute();
    renderPlay();
    renderResult();
    renderChain();
    renderLevel();
  }

  renderAll();
  focusIfDesktop(input);

  return () => {
    sc.dispose();
    map.destroy();
  };
}
