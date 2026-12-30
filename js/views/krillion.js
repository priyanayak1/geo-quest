import '../../css/views/krillion.css';
import { ALL_PLACE_NAMES, K_CATEGORY_META } from '../data/krillion.js';
import { matchAmong, normalize } from '../engine/fuzzy.js';
import {
  K_PACK_COUNT, K_ROUND_SIZE, K_SECONDS, K_TIER_META, dailyRound, easternDateKey, finalPoints, packRound, tierOf,
} from '../engine/krillionScoring.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { h, mount, scope, focusIfDesktop, isTouch } from '../lib/dom.js';
import { pageHead } from '../components/ui.js';

/**
 * Krillion Geography: name a valid answer before the 25 s timer runs out; rarer answers score more.
 * Daily Dive (same 7 prompts for everyone, keyed by the US Eastern date) + 30 replayable practice packs.
 *
 * @typedef {{ kind: 'daily'|'pack', id: string|number, prompts: any[] }} Game
 * @typedef {import('../store/progress.js').KRoundResult} KRoundResult
 */

const MAX_SUGGEST_DESKTOP = 6;
const MAX_SUGGEST_TOUCH = 4;

/** Decorative rising bubbles (random, built once per card). */
function bubbles() {
  return h('div', { class: 'k-bubbles', 'aria-hidden': 'true' }, Array.from({ length: 12 }, () => {
    const size = 6 + Math.random() * 18;
    return h('span', { style: { left: `${Math.random() * 100}%`, width: `${size}px`, height: `${size}px`, animationDuration: `${6 + Math.random() * 8}s`, animationDelay: `${-Math.random() * 10}s` } });
  }));
}

/** Circular countdown. Returns `{ el, set(left) }` so the 120 ms ticks only touch two attributes. */
function createTimer() {
  const r = 28;
  const c = 2 * Math.PI * r;
  const ring = h('circle', { cx: 32, cy: 32, r, stroke: 'white', 'stroke-width': 6, fill: 'none', 'stroke-dasharray': c, 'stroke-dashoffset': 0, 'stroke-linecap': 'round', style: 'transition: stroke-dashoffset 0.25s linear' });
  const num = h('b', null, String(K_SECONDS));
  const el = h('div', { class: 'k-timer', role: 'timer', 'aria-label': 'Seconds left' },
    h('svg', { viewBox: '0 0 64 64' }, h('circle', { cx: 32, cy: 32, r, stroke: 'rgba(255,255,255,0.2)', 'stroke-width': 6, fill: 'none' }), ring),
    num);
  return {
    el,
    set(left) {
      const color = left <= 5 ? 'var(--coral)' : left <= 10 ? 'var(--sun)' : 'white';
      ring.setAttribute('stroke', color);
      ring.setAttribute('stroke-dashoffset', String(c * (1 - left / K_SECONDS)));
      num.style.color = color;
      num.textContent = String(Math.ceil(left));
    },
  };
}

export default function render(root) {
  const sc = scope();
  /** cleanup of the current sub-screen (round timers etc.) */
  let subCleanup = null;
  let screen = 'landing';

  const show = (fn) => {
    subCleanup?.();
    subCleanup = null;
    subCleanup = fn() ?? null;
    window.scrollTo(0, 0);
  };

  const today = () => easternDateKey();

  // ---------- landing ----------
  function landing() {
    screen = 'landing';
    const { krillionDaily: daily, krillionPacks: packs } = store.state;
    const key = today();
    const todayRes = daily[key];

    const dailyCard = h('div', { class: 'card k-ocean k-daily' },
      bubbles(),
      h('span', { class: 'k-cat' }, '🐋 Daily Dive'),
      h('h2', { class: 'k-daily-title' }, 'Today’s 7 prompts'),
      h('p', { class: 'muted' }, 'Same prompts for everyone today. Resets at midnight Eastern Time.'),
      todayRes
        ? [
          h('p', { class: 'k-daily-score' }, `${todayRes.score} / 700`),
          h('button', { class: 'btn sun', onclick: () => showResults(todayRes, dailyRound(key), `Daily Dive · ${key}`) }, 'See my results'),
        ]
        : h('button', { id: 'start-daily', class: 'btn sun big', onclick: () => startRound({ kind: 'daily', id: key, prompts: dailyRound(key) }) }, 'Dive in 🌊'));

    const howTo = h('details', { class: 'card k-how' },
      h('summary', null, h('span', null, 'How to play')),
      h('ul', null,
        h('li', null, h('b', null, '7 prompts'), ', ', h('b', null, `${K_SECONDS} seconds`), ' each.'),
        h('li', null, 'Type ', h('b', null, 'any valid answer'), '. Wrong guesses just let you try again.'),
        h('li', null, 'Obvious answers score little: 🦠 Plankton.'),
        h('li', null, 'Rare picks score big: 🐙 Deep Cut, up to 🐋 ', h('b', null, 'One in a Krillion'), ' (100 pts + fun fact).'),
        h('li', null, 'Running out of time scores 0. Typos are OK!')));

    const packBtns = Array.from({ length: K_PACK_COUNT }, (_, i) => i + 1).map((n) => {
      const p = packs[n];
      return h('button', {
        id: `pack-${n}`,
        class: `k-pack ${p ? 'played' : ''}`,
        'aria-label': `Pack ${n}${p ? `, ${p.score} points` : ', new'}`,
        onclick: () => startRound({ kind: 'pack', id: n, prompts: packRound(n) }),
      }, h('span', null, `#${n}`, h('small', null, p ? `${p.score} pts` : 'new')));
    });

    mount(root, h('div', { class: 'fade-in k-wrap k-landing' },
      pageHead({ emoji: '🦐', color: 'var(--grape-soft)', title: 'Krillion Geography', sub: 'Name a valid answer before time runs out. The rarer your answer, the more points you score!' }),
      h('div', { class: 'k-top' }, dailyCard, howTo),
      h('div', { class: 'card k-packs-card' },
        h('div', { class: 'row k-packs-head' }, h('h3', null, 'Practice packs'), h('span', { class: 'tiny' }, 'Numbered rounds you can replay any time')),
        h('div', { class: 'k-packs' }, packBtns))));
  }

  // ---------- round ----------
  /** @param {Game} game */
  function startRound(game) {
    show(() => runRound(game));
  }

  /** @param {Game} game */
  function runRound(game) {
    screen = 'round';
    const rsc = scope();
    let idx = 0;
    /** @type {KRoundResult['answers']} */
    let answers = [];
    /** @type {{ index: number, points: number } | null} */
    let reveal = null;
    let revealAt = 0;
    let sel = -1;
    let suggestions = [];
    let deadline = Date.now() + K_SECONDS * 1000;
    let tick = null;
    let done = false;

    const prompt = () => game.prompts[idx];
    const score = () => answers.reduce((s, a) => s + a.points, 0);

    // persistent pieces
    const timer = createTimer();
    const dots = h('div', { class: 'k-dots', 'aria-hidden': 'true' });
    const scoreEl = h('b', { class: 'k-score', 'aria-live': 'polite' });
    const catEl = h('span', { class: 'k-cat' });
    const promptEl = h('div', { class: 'k-prompt', id: 'k-prompt' });
    const input = h('input', {
      id: 'k-input', class: 'type-input', placeholder: 'Type an answer…', autocomplete: 'off', autocorrect: 'off',
      autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'Your answer', 'aria-autocomplete': 'list',
    });
    const suggestEl = h('div', { class: 'suggest', role: 'listbox', hidden: true });
    const typeBox = h('div', { class: 'type-box' }, input, h('button', { class: 'btn sun', type: 'submit', id: 'k-go' }, 'Go'));
    const form = h('form', { class: 'k-input-wrap', autocomplete: 'off' }, suggestEl, typeBox);
    const msgEl = h('p', { class: 'muted k-msg', 'aria-live': 'polite' });
    const askEl = h('div', { class: 'k-ask' }, form, msgEl);
    const revealEl = h('div', { class: 'k-reveal fade-in', hidden: true });
    const quitBtn = h('button', { class: 'icon-btn k-quit', type: 'button', 'aria-label': 'Quit round', title: 'Quit round', onclick: quit }, '✕');

    mount(root, h('div', { class: 'k-wrap fade-in k-round' },
      h('div', { class: 'card k-ocean k-play' },
        bubbles(),
        h('div', { class: 'k-bar' }, quitBtn, dots, h('span', { class: 'spacer' }), scoreEl, timer.el),
        h('div', { class: 'k-cat-row' }, catEl),
        promptEl,
        askEl,
        revealEl)));

    function renderHead() {
      mount(dots, game.prompts.map((_, i) => h('i', { class: i < idx || (i === idx && reveal) ? 'done' : i === idx ? 'cur' : '' })));
      const s = score();
      scoreEl.textContent = `${s} ${s === 1 ? 'pt' : 'pts'}`;
      timer.el.hidden = !!reveal;
    }

    function renderSuggest() {
      if (!suggestions.length) {
        suggestEl.hidden = true;
        suggestEl.replaceChildren();
        input.removeAttribute('aria-activedescendant');
        return;
      }
      suggestEl.hidden = false;
      mount(suggestEl, suggestions.map((s, i) => h('button', {
        type: 'button', role: 'option', id: `k-sug-${i}`, class: i === sel ? 'on' : '', 'aria-selected': i === sel ? 'true' : 'false',
        // pointerdown + preventDefault keeps the input focused (phone keyboard stays open)
        onpointerdown: (e) => e.preventDefault(),
        onclick: () => submit(s),
      }, s)));
      if (sel >= 0) input.setAttribute('aria-activedescendant', `k-sug-${sel}`);
      else input.removeAttribute('aria-activedescendant');
    }

    function computeSuggestions() {
      const n = normalize(input.value);
      const max = isTouch() ? MAX_SUGGEST_TOUCH : MAX_SUGGEST_DESKTOP;
      suggestions = n.length < 2 ? [] : ALL_PLACE_NAMES.filter((p) => normalize(p).startsWith(n)).slice(0, max);
    }

    function renderReveal() {
      const p = prompt();
      const others = p.answers.map((a, i) => ({ ...a, pts: finalPoints(p, i), i })).sort((a, b) => b.pts - a.pts);
      let result;
      if (reveal.index >= 0) {
        const tier = tierOf(reveal.points);
        const meta = K_TIER_META[tier];
        const factText = p.answers[reveal.index].fact || p.fact;
        result = [
          h('div', { class: 'k-tier', style: { background: `color-mix(in srgb, ${meta.color} 35%, transparent)` } },
            h('span', { class: 't-emoji' }, meta.emoji),
            h('span', { class: 't-name' }, tier),
            h('span', { class: 't-pts' }, `${p.answers[reveal.index].name} · +${reveal.points}`)),
          factText ? h('p', { class: 'k-fact' }, `💡 ${factText}`) : null,
        ];
      } else {
        result = [
          h('div', { class: 'k-tier' }, h('span', { class: 't-emoji' }, '⏰'), h('span', { class: 't-name' }, 'Time’s up!'), h('span', { class: 't-pts' }, '+0')),
          p.fact ? h('p', { class: 'k-fact' }, `💡 ${p.fact}`) : null,
        ];
      }
      const nextBtn = h('button', { id: 'k-next', class: 'btn sun k-next', type: 'button', onclick: next }, idx + 1 >= K_ROUND_SIZE ? 'See results 🐋' : 'Next prompt →');
      mount(revealEl,
        result,
        h('div', null, nextBtn),
        h('p', { class: 'muted k-others-label' }, 'Other answers (and their points):'),
        h('div', { class: 'k-others' },
          others.slice(0, 14).map((o) => h('span', { class: o.i === reveal.index ? 'mine' : '' }, `${o.name} ${o.pts}`)),
          others.length > 14 ? h('span', null, `+${others.length - 14} more`) : null));
      queueMicrotask(() => focusIfDesktop(nextBtn));
    }

    function renderPrompt() {
      const p = prompt();
      const meta = K_CATEGORY_META[p.category];
      catEl.textContent = `${meta.emoji} ${p.category}`;
      promptEl.textContent = p.text;
    }

    function startTimer() {
      stopTimer();
      tick = setInterval(() => {
        const l = Math.max(0, (deadline - Date.now()) / 1000);
        timer.set(l);
        if (l <= 5 && l > 0 && Math.abs(l - Math.round(l)) < 0.13) sfx.tick();
        if (l <= 0) {
          stopTimer();
          sfx.wrong();
          answers = [...answers, { promptId: prompt().id, answer: null, points: 0 }];
          showReveal({ index: -1, points: 0 });
        }
      }, 120);
    }
    function stopTimer() {
      if (tick) clearInterval(tick);
      tick = null;
    }

    function showReveal(r) {
      reveal = r;
      revealAt = Date.now();
      input.value = '';
      input.blur(); // closes the phone keyboard so the result + Next are visible
      suggestions = [];
      sel = -1;
      renderSuggest();
      msgEl.textContent = '';
      askEl.hidden = true;
      revealEl.hidden = false;
      renderHead();
      renderReveal();
    }

    function beginPrompt() {
      reveal = null;
      sel = -1;
      suggestions = [];
      input.value = '';
      msgEl.textContent = '';
      renderSuggest();
      revealEl.hidden = true;
      revealEl.replaceChildren();
      askEl.hidden = false;
      deadline = Date.now() + K_SECONDS * 1000;
      timer.set(K_SECONDS);
      renderPrompt();
      renderHead();
      startTimer();
      focusIfDesktop(input);
    }

    function submit(text) {
      if (reveal || !text.trim()) return;
      const p = prompt();
      const m = matchAmong(text, p.answers, ALL_PLACE_NAMES);
      if (m.index < 0) {
        sfx.wrong();
        form.classList.remove('shake');
        void form.offsetWidth; // restart the animation
        form.classList.add('shake');
        rsc.timeout(() => form.classList.remove('shake'), 400);
        msgEl.textContent = `“${text}” isn’t a valid answer. Keep trying!`;
        input.value = '';
        suggestions = [];
        sel = -1;
        renderSuggest();
        return;
      }
      stopTimer();
      const pts = finalPoints(p, m.index);
      if (pts >= 100) {
        sfx.big();
        celebrate(0.8);
      } else sfx.correct();
      answers = [...answers, { promptId: p.id, answer: p.answers[m.index].name, points: pts }];
      showReveal({ index: m.index, points: pts });
    }

    function next() {
      if (!reveal || done) return;
      if (idx + 1 >= game.prompts.length) {
        done = true;
        stopTimer();
        const res = { score: score(), answers, at: Date.now() };
        store.recordKrillion(game.kind, game.id, res);
        showResults(res, game.prompts, game.kind === 'daily' ? `Daily Dive · ${game.id}` : `Pack #${game.id}`);
      } else {
        idx++;
        beginPrompt();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function quit() {
      done = true;
      stopTimer();
      show(landing);
    }

    // events
    rsc.on(form, 'submit', (e) => {
      e.preventDefault();
      submit(sel >= 0 && suggestions[sel] ? suggestions[sel] : input.value);
      sel = -1;
    });
    rsc.on(input, 'input', () => {
      sel = -1;
      computeSuggestions();
      renderSuggest();
    });
    rsc.on(input, 'keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        sel = Math.min(suggestions.length - 1, sel + 1);
        renderSuggest();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        sel = Math.max(-1, sel - 1);
        renderSuggest();
      } else if (e.key === 'Escape' && suggestions.length) {
        suggestions = [];
        sel = -1;
        renderSuggest();
      }
    });
    rsc.on(window, 'keydown', (e) => {
      // Enter moves on after a short pause (so the Enter that submitted the answer doesn't skip the result)
      if (e.key !== 'Enter' || !reveal || Date.now() - revealAt < 300) return;
      if (e.target instanceof HTMLButtonElement) return; // native click handles it
      e.preventDefault();
      next();
    });

    beginPrompt();

    return () => {
      done = true;
      stopTimer();
      rsc.dispose();
    };
  }

  // ---------- results ----------
  /**
   * @param {KRoundResult} res
   * @param {any[]} prompts
   * @param {string} title
   */
  function showResults(res, prompts, title) {
    show(() => results(res, prompts, title));
  }

  function results(res, prompts, title) {
    screen = 'results';
    const grid = res.answers.map((a) => (a.answer ? K_TIER_META[tierOf(a.points)].emoji : '⬛')).join('');
    if (res.score >= 400) celebrate(1.2);
    const shareBtn = h('button', { class: 'btn sun k-share', type: 'button', id: 'k-share' }, 'Share result 📋');
    shareBtn.addEventListener('click', async () => {
      const text = `🌍 Krillion Geography: ${title}\n${grid}\n${res.score}/700`;
      try {
        await navigator.clipboard.writeText(text);
        shareBtn.textContent = 'Copied! ✅';
      } catch {
        // clipboard blocked (e.g. some in-app browsers): fall back to the native share sheet
        try {
          if (navigator.share) await navigator.share({ text });
        } catch {
          /* ignore */
        }
      }
    });
    mount(root, h('div', { class: 'k-wrap fade-in k-results' },
      h('div', { class: 'card k-ocean k-results-card' },
        bubbles(),
        h('span', { class: 'k-cat' }, title),
        h('h1', { class: 'k-results-score' }, String(res.score), ' ', h('span', null, '/ 700')),
        h('div', { class: 'k-results-grid', 'aria-label': 'Result emoji grid' }, grid),
        shareBtn),
      h('div', { class: 'card k-results-list' },
        res.answers.map((a, i) => {
          const p = prompts.find((x) => x.id === a.promptId) ?? prompts[i];
          return h('div', { class: 'k-res-row' },
            h('span', { class: 'k-res-emoji' }, a.answer ? K_TIER_META[tierOf(a.points)].emoji : '⏰'),
            h('span', { class: 'k-res-text' }, h('b', null, p?.text ?? ''), h('br'), h('span', { class: 'muted' }, a.answer ?? 'No answer')),
            h('b', { class: 'k-res-pts' }, `+${a.points}`));
        })),
      h('button', { class: 'btn ocean k-back', type: 'button', onclick: () => show(landing) }, '← Back to Krillion')));
  }

  // Keep the landing (scores, played packs) in sync with the store.
  sc.add(store.subscribe(() => {
    if (screen === 'landing') landing();
  }));

  landing();

  return () => {
    subCleanup?.();
    sc.dispose();
  };
}
