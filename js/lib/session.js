import { pickSession } from '../engine/srs.js';
import { runQuiz } from '../components/quizRunner.js';
import { store } from '../store/progress.js';

/**
 * Choose the questions for a session: spaced-repetition pick from the pool,
 * or exactly `onlyKeys` (e.g. "practice missed").
 * @template {{ key: string }} Q
 * @param {Q[]} all
 * @param {number} size
 * @param {'smart'|'random'|'alpha'} order
 * @param {string[]} [onlyKeys]
 * @returns {Q[]}
 */
export function pickQuestions(all, size, order, onlyKeys) {
  if (onlyKeys) return all.filter((q) => onlyKeys.includes(q.key));
  return pickSession(all, (q) => q.key, store.state.cards, size, order);
}

/**
 * Swaps a page's setup screen for a running quiz and back again.
 *
 *   const session = quizSession(root, showSetup);
 *   session.start({ title, quizKey, build: () => questions });
 *   return () => session.dispose();
 *
 * @param {HTMLElement} root
 * @param {() => void} showSetup  re-renders the setup screen (called on Quit / Change quiz)
 */
export function quizSession(root, showSetup) {
  let stop = null;
  const end = () => {
    stop?.();
    stop = null;
  };
  function start(cfg, onlyKeys) {
    end();
    const { sessionSize, order } = store.state.settings;
    const questions = pickQuestions(cfg.build(), sessionSize, order, onlyKeys);
    window.scrollTo({ top: 0 });
    stop = runQuiz(root, {
      title: cfg.title,
      quizKey: cfg.quizKey,
      questions,
      onExit: () => {
        end();
        showSetup();
      },
      onRestart: (keys) => start(cfg, keys),
    });
  }
  return { start, dispose: end, get running() {
    return !!stop;
  } };
}
