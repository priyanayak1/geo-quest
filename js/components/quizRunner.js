import { matchAnswer } from '../engine/fuzzy.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { h, mount, scope, focusIfDesktop } from '../lib/dom.js';
import { canSpeak, speak, stopSpeaking } from '../lib/speech.js';
import { countriesForScope } from '../data/packs.js';
import { createGeoMap } from './geoMap.js';
import { createGlobe } from './globe.js';
import { flag, speakButton } from './ui.js';

const MAX_CLICK_TRIES = 3;

/** SM-2 grade for an answer. */
function gradeFor(q, o, ms) {
  if (o.status === 'wrong') return 0;
  if (q.mode === 'click') return (o.tries ?? 1) === 1 ? 5 : 3;
  if (o.status === 'close') return 3;
  if (q.mode === 'type') return 5;
  return ms < 5000 ? 5 : 4;
}

/**
 * Runs a quiz session inside `root`.
 *  - missed questions are asked again once at the end (except click-the-map rounds, where
 *    the missed area would be the only uncoloured one left)
 *  - optional follow-up question (e.g. "now name its capital")
 *  - spaced-repetition grading, streaks, sounds, confetti, pronunciation
 *
 * @param {HTMLElement} root
 * @param {{ title: string, quizKey: string, questions: import('../engine/quizBuilder.js').Question[], onExit: () => void, onRestart: (onlyKeys?: string[]) => void }} props
 * @returns {() => void} cleanup
 */
export function runQuiz(root, { title, quizKey, questions, onExit, onRestart }) {
  const sc = scope();
  let queue = questions.map((_, i) => i);
  let pos = 0;
  const first = {};
  let outcome = null;
  let inFollowUp = false;
  let followOutcome = null;
  let clickTries = [];
  const doneIds = {};
  let streak = 0;
  let finished = false;
  let startedAt = Date.now();

  // persistent visuals (re-used between questions so maps don't flicker)
  let map = null;
  let mapKey = '';
  let globe = null;

  const head = h('div', { class: 'quiz-head' });
  const visualCard = h('div', { class: 'card visual-card' });
  const card = h('div', { class: 'card quiz-card' });
  const actions = h('div', { class: 'quiz-actions' });
  const wrap = h('div', { class: 'quiz fade-in' }, head, visualCard, card, actions);
  mount(root, wrap);

  const base = () => questions[queue[pos]];
  const cur = () => (inFollowUp && base()?.followUp ? base().followUp : base());
  const activeOutcome = () => (inFollowUp ? followOutcome : outcome);
  const canAdvance = () => !!activeOutcome() && (inFollowUp || !(base().followUp && outcome && outcome.status !== 'wrong'));
  const autoSpeak = () => !!store.state.settings.autoSpeak;

  function onQuestionShown() {
    startedAt = Date.now();
    stopSpeaking();
    const q = cur();
    if (autoSpeak() && q?.speakPrompt) speak(q.speakPrompt, { lang: q.speakPromptLang });
  }

  function submit(o) {
    const q = cur();
    if (!q || activeOutcome()) return;
    const b = base();
    store.recordAnswer(q.key, gradeFor(q, o, Date.now() - startedAt));
    if (o.status === 'wrong') {
      sfx.wrong();
      streak = 0;
    } else {
      if (o.status === 'close') sfx.close();
      else sfx.correct();
      streak++;
      if (streak % 5 === 0) celebrate(0.5);
    }
    if (!(q.key in first)) first[q.key] = o.status !== 'wrong';
    if (inFollowUp) {
      followOutcome = o;
    } else {
      outcome = o;
      const isMapClick = (b.visual?.kind === 'map' || b.visual?.kind === 'overlay') && b.mode === 'click';
      if (isMapClick) doneIds[b.visual.target] = o.status === 'wrong' ? 'missed' : 'done';
      const idx = queue[pos];
      if (!isMapClick && o.status === 'wrong' && !queue.slice(pos + 1).includes(idx) && queue.filter((x) => x === idx).length < 2) {
        queue = [...queue, idx];
      }
    }
    if (autoSpeak() && q.answer && q.answer !== q.speakPrompt) speak(q.answer, { lang: q.speakAnswerLang });
    render();
  }

  function next() {
    if (!activeOutcome()) return;
    const b = base();
    if (!inFollowUp && b.followUp && outcome && outcome.status !== 'wrong') {
      inFollowUp = true;
      render();
      onQuestionShown();
      return;
    }
    outcome = null;
    followOutcome = null;
    inFollowUp = false;
    clickTries = [];
    if (pos + 1 >= queue.length) finish();
    else {
      pos++;
      render();
      onQuestionShown();
    }
  }

  sc.on(window, 'keydown', (e) => {
    if (finished) return;
    if (e.key === 'Enter' && activeOutcome() && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      next();
      return;
    }
    const q = cur();
    if (q?.mode === 'mcq' && !activeOutcome() && !(e.target instanceof HTMLInputElement)) {
      const n = Number(e.key);
      const choices = q.choices ?? [];
      if (n >= 1 && n <= choices.length) submit({ status: choices[n - 1] === q.answer ? 'exact' : 'wrong', given: choices[n - 1] });
    }
  });

  // ---------- rendering ----------
  function renderVisual(q, b) {
    const v = q.visual ?? b.visual;
    visualCard.className = `card visual-card ${v ? `v-${v.kind}` : ''}`;
    wrap.classList.toggle('full', !v);
    if (!v) {
      visualCard.hidden = true;
      return;
    }
    visualCard.hidden = false;

    if (v.kind === 'globe') {
      if (map) (map.destroy(), (map = null), (mapKey = ''));
      if (!globe) {
        globe = createGlobe({ focusId: v.countryId, maxSize: 400 });
        mount(visualCard, h('div', { class: 'globe-box' }, globe.el));
      } else globe.setFocus(v.countryId);
      return;
    }
    if (globe) (globe.destroy(), (globe = null));

    if (v.kind === 'flag') {
      if (map) (map.destroy(), (map = null), (mapKey = ''));
      mount(visualCard, flag(v.iso2, true));
      return;
    }

    // maps (river, overlay pins/features, or click/name)
    let opts;
    const revealLabel = outcome?.status === 'wrong' ? b.answer : undefined;
    if (v.kind === 'river') {
      opts = { map: 'world', riverId: v.riverId, label: 'River map', marks: {}, onPick: undefined, focusId: undefined };
    } else if (v.kind === 'overlay') {
      const marks = { ...doneIds };
      let onPick;
      if (b.mode === 'click' && b.visual?.kind === 'overlay') {
        const target = b.visual.target;
        if (outcome) {
          marks[target] = outcome.status === 'wrong' ? 'reveal' : 'ok';
        } else {
          for (const id of clickTries) marks[id] = 'miss';
          delete marks[target];
          onPick = (id) => {
            if (outcome) return;
            if (id === target) submit({ status: 'exact', tries: clickTries.length + 1 });
            else if (!clickTries.includes(id)) {
              clickTries = [...clickTries, id];
              sfx.wrong();
              if (clickTries.length >= MAX_CLICK_TRIES) submit({ status: 'wrong', tries: clickTries.length });
              else render();
            }
          };
        }
      } else {
        const hl = (b.visual?.kind === 'overlay' && b.visual.highlight) || v.highlight;
        if (hl) marks[hl] = outcome && !inFollowUp ? (outcome.status === 'wrong' ? 'miss' : 'ok') : 'hl';
      }
      opts = {
        map: 'world',
        box: v.box,
        overlays: v.overlays,
        overlayKind: v.overlayKind,
        marks,
        revealLabel,
        onPick,
        focusId: undefined,
        label: title,
        riverId: undefined,
      };
    } else {
      const marks = { ...doneIds };
      let onPick;
      if (b.mode === 'click' && b.visual?.kind === 'map') {
        const target = b.visual.target;
        if (outcome) {
          marks[target] = outcome.status === 'wrong' ? 'reveal' : 'ok';
        } else {
          for (const id of clickTries) marks[id] = 'miss';
          delete marks[target];
          onPick = (id) => {
            if (outcome) return;
            if (id === target) submit({ status: 'exact', tries: clickTries.length + 1 });
            else if (!clickTries.includes(id)) {
              clickTries = [...clickTries, id];
              sfx.wrong();
              if (clickTries.length >= MAX_CLICK_TRIES) submit({ status: 'wrong', tries: clickTries.length });
              else render();
            }
          };
        }
      } else {
        const hl = (b.visual?.kind === 'map' && b.visual.highlight) || v.highlight;
        if (hl) marks[hl] = outcome && !inFollowUp ? (outcome.status === 'wrong' ? 'miss' : 'ok') : 'hl';
      }
      // Keep camera steady on click-mode reveals/misses so zoomed iPad/phone maps don't jump disorientingly
      const focus = b.visual?.kind === 'map' && b.mode !== 'click' ? b.visual.highlight : undefined;
      const cont = b.visual?.kind === 'map' ? b.visual.continent : undefined;
      const clickable = v.map === 'world' && cont && cont !== 'World' ? new Set(countriesForScope(cont).map((c) => c.id)) : undefined;
      opts = { map: v.map, continent: cont, clickable, colorful: false, marks, revealLabel, onPick, focusId: focus, label: title, riverId: undefined };
    }
    const key = `${opts.map}|${opts.continent ?? ''}|${opts.riverId ?? ''}|${opts.overlayKind ?? ''}|${(opts.box ?? []).join(',')}|${opts.overlays?.length ?? 0}`;
    if (map && key === mapKey) {
      map.update(opts);
    } else {
      if (map) map.destroy();
      map = createGeoMap(opts);
      mapKey = key;
      mount(visualCard, map.el);
    }
  }

  function feedback(q, o) {
    const sb = (label) => speakButton(q.answer, { lang: q.speakAnswerLang, label, size: 'sm' });
    if (o.status === 'exact') {
      return h('div', { class: 'feedback good fade-in' }, h('span', { class: 'big' }, '✅ Correct!'),
        q.mode === 'click' && (o.tries ?? 1) > 1 ? `Found it on try ${o.tries}. ` : 'Nice one. ', sb(q.answer));
    }
    if (o.status === 'close') {
      return h('div', { class: 'feedback close fade-in' }, h('span', { class: 'big' }, '✅ Accepted!'),
        'Close enough. It’s spelled ', h('b', null, q.answer), '. ', sb());
    }
    return h('div', { class: 'feedback bad fade-in' }, h('span', { class: 'big' }, '❌ Not quite'),
      o.given ? ['You said ', h('b', null, o.given), '. '] : null,
      'The answer is ', h('b', null, q.answer), ' ', sb(), '.',
      q.mode === 'click' ? ' It’s flashing on the map. Added to your practice list.' : ' We’ll bring this one back soon.');
  }

  function choicesEl(q, o) {
    const choices = q.choices ?? [];
    const compact = !q.choiceFlags && choices.every((c) => c.length <= 16);
    return h('div', { class: `choices ${compact ? 'compact' : ''} ${q.choiceFlags ? 'flags' : ''}` }, choices.map((c, i) => {
      let cls = 'choice';
      if (o) cls += c === q.answer ? ' correct' : c === o.given ? ' wrong' : ' dim';
      const pick = () => submit({ status: c === q.answer ? 'exact' : 'wrong', given: c });
      const fl = q.choiceFlags?.[i];
      if (fl) {
        return h('button', { id: `choice-${i + 1}`, class: `${cls} flag-choice`, disabled: !!o, onclick: pick, 'aria-label': `Flag option ${i + 1}` },
          h('span', { class: `fi fi-${fl}` }), o ? h('div', { class: 'flag-name' }, c) : null);
      }
      return h('div', { class: 'choice-wrap' },
        h('button', { id: `choice-${i + 1}`, class: cls, disabled: !!o, onclick: pick, 'aria-label': c },
          h('span', { class: 'key' }, String(i + 1)), h('span', { class: 'choice-label' }, c)),
        speakButton(c, { lang: q.choiceLangs?.[i], size: 'sm', className: 'choice-speak' }));
    }));
  }

  function typeEl(q, o) {
    const input = h('input', { id: 'answer-input', class: 'type-input', placeholder: 'Type your answer…', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', disabled: !!o, value: o?.given ?? '' });
    const form = h('form', { class: 'type-box', onsubmit: (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val || activeOutcome()) return;
      const r = matchAnswer(val, q.accepted, q.competitors);
      submit({ status: r.status, given: val });
    } }, input, o ? null : h('button', { class: 'btn ocean', type: 'submit', id: 'submit-answer' }, 'Check'));
    if (!o) queueMicrotask(() => focusIfDesktop(input));
    return form;
  }

  function render() {
    const b = base();
    const q = cur();
    if (!q) return;
    const o = activeOutcome();
    renderVisual(q, b);

    // header: quit · title · count · auto-pronounce
    const auto = autoSpeak();
    mount(head,
      h('div', { class: 'quiz-meta' },
        h('button', { class: 'icon-btn', 'aria-label': 'Quit quiz', title: 'Quit', onclick: onExit }, '✕'),
        h('span', { class: 'qm-title' }, title),
        h('span', { class: 'qm-count' }, `${pos + 1} / ${queue.length}${streak >= 3 ? ` · 🔥 ${streak}` : ''}`),
        canSpeak() ? h('button', {
          class: `icon-btn ${auto ? 'active-toggle' : ''}`,
          'aria-pressed': auto ? 'true' : 'false',
          'aria-label': auto ? 'Auto-pronounce on' : 'Auto-pronounce off',
          title: 'Automatically read out place names',
          onclick: () => (store.updateSettings({ autoSpeak: !auto }), render()),
        }, auto ? '🔊' : '🔈') : null),
      h('div', { class: 'progress-bar' }, h('div', { style: { width: `${(pos / queue.length) * 100}%` } })));

    const v = q.visual ?? b.visual;
    const triesLeft = MAX_CLICK_TRIES - clickTries.length;
    const isOverlay = v?.kind === 'overlay';
    const isWorld = b.visual?.kind === 'map' && b.visual.map === 'world';
    mount(card,
      h('div', { class: 'question-text', id: 'question-text' },
        q.promptFlag ? h('span', { class: `fi fi-${q.promptFlag} prompt-flag`, 'aria-hidden': 'true' }) : null,
        h('span', null, q.text),
        q.speakPrompt ? speakButton(q.speakPrompt, { lang: q.speakPromptLang }) : null),
      q.clue ? h('p', { class: 'muted question-clue' }, q.clue) : null,
      q.mode === 'mcq' ? choicesEl(q, o) : null,
      q.mode === 'type' ? typeEl(q, o) : null,
      q.mode === 'click' && !o ? h('p', { class: 'muted click-hint' },
        isOverlay ? 'Tap the matching pin on the map! ' : 'Tap it on the map! ',
        clickTries.length > 0 ? h('b', { class: 'bad-text' }, `Not quite: ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`) : null,
        h('br'),
        h('span', { class: 'tiny' }, isOverlay
          ? 'Pinch or use + / − to zoom, drag to pan.'
          : `Pinch or use + / − to zoom, drag to pan. ${isWorld ? 'Tiny countries show up as dots.' : 'Small states and islands have circles around them.'}`)) : null,
      o ? feedback(q, o) : null,
      o && q.fact ? h('div', { class: 'fact fade-in' }, h('span', { class: 'fact-emoji' }, v?.kind === 'river' ? '🐟' : '💡'), h('span', null, q.fact)) : null,
    );

    // sticky action bar
    const nextLabel = !canAdvance() ? 'Guess the capital →' : pos + 1 >= queue.length ? 'See results 🎉' : 'Next →';
    mount(actions,
      o
        ? [h('button', { id: 'next-btn', class: 'btn ocean grow', onclick: next }, nextLabel), h('span', { class: 'kbd-hint' }, 'or press ', h('kbd', null, 'Enter'))]
        : q.mode === 'click'
          ? h('button', { class: 'btn ghost grow', onclick: () => submit({ status: 'wrong', tries: MAX_CLICK_TRIES }) }, '🤷 Show me')
          : h('button', { class: 'btn ghost grow', onclick: () => submit({ status: 'wrong' }) }, '🤷 I don’t know'));
    if (o) queueMicrotask(() => focusIfDesktop(actions.querySelector('#next-btn')));
  }

  function finish() {
    finished = true;
    stopSpeaking();
    if (map) (map.destroy(), (map = null));
    if (globe) (globe.destroy(), (globe = null));
    const keys = Object.keys(first);
    const right = keys.filter((k) => first[k]).length;
    const pct = keys.length ? Math.round((right / keys.length) * 100) : 0;
    store.finishSession(quizKey, pct);
    if (pct >= 80) {
      sfx.big();
      celebrate(1.4);
    }
    const missed = questions.filter((x) => first[x.key] === false || (x.followUp && first[x.followUp.key] === false));
    const missedLabels = questions.flatMap((x) => {
      const out = [];
      if (first[x.key] === false) out.push(x.answer);
      if (x.followUp && first[x.followUp.key] === false) out.push(`${x.answer} → ${x.followUp.answer}`);
      return out;
    });
    mount(root, h('div', { class: 'card summary fade-in' },
      h('h2', null, pct >= 90 ? 'Geography genius! 🏆' : pct >= 70 ? 'Great job! 🌟' : pct >= 40 ? 'Nice work, keep going! 🚀' : 'Every expert started somewhere 🌱'),
      h('div', { class: 'score-ring', style: { '--p': pct } }, h('div', null, `${pct}%`)),
      h('p', { class: 'muted' }, 'You got ', h('b', null, right), ' of ', h('b', null, keys.length), ' right on the first try. GeoQuest will bring back the ones you missed sooner, so they stick.'),
      missedLabels.length ? [h('h3', null, 'Practice these 🎯'), h('div', { class: 'missed-list' }, missedLabels.map((m) => h('span', null, m)))] : null,
      h('div', { class: 'row center' },
        missed.length ? h('button', { id: 'practice-missed', class: 'btn coral', onclick: () => onRestart(missed.map((m) => m.key)) }, `Practice missed (${missed.length})`) : null,
        h('button', { id: 'play-again', class: 'btn ocean', onclick: () => onRestart() }, 'Play again'),
        h('button', { class: 'btn ghost', onclick: onExit }, 'Change quiz'))));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  render();
  onQuestionShown();

  return () => {
    sc.dispose();
    stopSpeaking();
    map?.destroy();
    globe?.destroy();
  };
}
