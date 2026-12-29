import { store } from '../store/progress.js';
import { strength, shuffle } from '../engine/srs.js';
import { questionFromKey } from '../engine/quizBuilder.js';
import { h, mount } from '../lib/dom.js';
import { runQuiz } from '../components/quizRunner.js';
import { pageHead } from '../components/ui.js';

const MAX_PER_SESSION = 20;

/** Card keys that are due now, weakest first. */
function computeDue() {
  const now = Date.now();
  return Object.entries(store.state.cards)
    .filter(([, c]) => c.due <= now)
    .sort((a, b) => strength(a[1]) - strength(b[1]))
    .map(([k]) => k);
}

/**
 * Smart Review: a mixed session of everything that's due, from every quiz.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export default function render(root) {
  /** Due keys as of the last time a session started or ended (same as the old React memo). */
  let dueKeys = computeDue();
  /** @type {(() => void) | null} */
  let stopQuiz = null;

  function endQuiz() {
    stopQuiz?.();
    stopQuiz = null;
  }

  /** @param {string[]} keys */
  function startSession(keys) {
    endQuiz();
    // Like the old React memo: the due list is refreshed when a session starts/ends and
    // stays fixed during the session, so "Play again" replays what was due at its start.
    dueKeys = computeDue();
    const questions = shuffle(keys.slice(0, MAX_PER_SESSION)).map(questionFromKey).filter((q) => q !== null);
    if (!questions.length) {
      showIntro();
      return;
    }
    window.scrollTo({ top: 0 });
    stopQuiz = runQuiz(root, {
      title: 'Smart review',
      quizKey: 'review',
      questions,
      onExit: () => {
        endQuiz();
        dueKeys = computeDue();
        showIntro();
      },
      onRestart: (only) => startSession(only ?? dueKeys),
    });
  }

  function showIntro() {
    const n = dueKeys.length;
    mount(root, h('div', { class: 'fade-in' },
      pageHead({ emoji: '🧠', color: 'var(--sun-soft)', title: 'Smart Review', sub: 'A mix of everything you’re about to forget, from every quiz.' }),
      h('div', { class: 'card summary' },
        n
          ? [
            h('h2', null, `${n} facts ready`),
            h('p', { class: 'muted' }, `We’ll review up to ${MAX_PER_SESSION} at a time, weakest first.`),
            h('button', { id: 'start-review', type: 'button', class: 'btn coral big', onclick: () => startSession(dueKeys) }, 'Start review 🚀'),
          ]
          : [
            h('h2', null, 'All caught up! 🎉'),
            h('p', { class: 'muted' }, 'Nothing is due right now. Play a quiz to learn something new.'),
          ])));
  }

  showIntro();
  return endQuiz;
}
