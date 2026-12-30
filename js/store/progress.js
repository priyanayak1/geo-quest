import { review } from '../engine/srs.js';

/**
 * Progress store: a tiny observable object persisted to localStorage.
 *
 * It reads and writes the exact same format the React/zustand version used
 * (`{ state: {...}, version: 1 }` under the key `geoquest-v1`), so existing
 * players keep all their cards, streaks, Krillion results and settings.
 *
 * @typedef {{ score: number, answers: { promptId: string, answer: string|null, points: number }[], at: number }} KRoundResult
 * @typedef {{ theme: 'light'|'dark', sound: boolean, autoSpeak?: boolean, sessionSize: number, order: 'smart'|'random'|'alpha' }} Settings
 */

export const STORAGE_KEY = 'geoquest-v1';
const VERSION = 1;

const localDay = (d = new Date()) => d.toLocaleDateString('en-CA');

function bumpStreak(lastActiveDay, streakDays) {
  const today = localDay();
  if (lastActiveDay === today) return { lastActiveDay, streakDays };
  const yesterday = localDay(new Date(Date.now() - 86400000));
  return { lastActiveDay: today, streakDays: lastActiveDay === yesterday ? streakDays + 1 : 1 };
}

const initial = () => ({
  version: 1,
  cards: {},
  xp: 0,
  answered: 0,
  correct: 0,
  streakDays: 0,
  lastActiveDay: null,
  best: {},
  krillionDaily: {},
  krillionPacks: {},
  /** Daily 10 challenge: { completed: { 'YYYY-MM-DD': { score, total, results, secs } }, currentStreak, bestStreak } */
  daily10: { completed: {}, currentStreak: 0, bestStreak: 0 },
  /** Best run per timed pack (Fill-In, Cities, Landmarks…): { [packId]: { accuracy, secs, attempts, at } } */
  regionBest: {},
  settings: { theme: 'light', sound: true, autoSpeak: false, sessionSize: 15, order: 'smart', mapStyle: 'satellite', capitalChoices: 'capitals' },
});

export const PERSISTED_KEYS = Object.keys(initial());

/** Parse a raw localStorage value into a full state (missing keys fall back to defaults). */
export function hydrate(raw) {
  const base = initial();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw);
    const saved = parsed && typeof parsed === 'object' && parsed.state ? parsed.state : null;
    if (!saved) return base;
    const out = { ...base };
    for (const k of PERSISTED_KEYS) if (k in saved && saved[k] !== undefined) out[k] = saved[k];
    out.settings = { ...base.settings, ...(saved.settings || {}) };
    return out;
  } catch {
    return base;
  }
}

export function serialize(state) {
  const out = {};
  for (const k of PERSISTED_KEYS) out[k] = state[k];
  return JSON.stringify({ state: out, version: VERSION });
}

function safeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Create a store bound to a storage object (tests pass a fake one). */
export function createStore(storage = safeStorage()) {
  let state = hydrate(storage?.getItem(STORAGE_KEY));
  const subs = new Set();

  const set = (patch) => {
    const p = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...p };
    try {
      storage?.setItem(STORAGE_KEY, serialize(state));
    } catch {
      /* storage full or blocked: keep going in memory */
    }
    for (const fn of subs) fn(state);
  };

  return {
    get state() {
      return state;
    },
    /** Subscribe to changes; returns an unsubscribe function. */
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    set,
    recordAnswer(key, grade) {
      set((s) => ({
        cards: { ...s.cards, [key]: review(s.cards[key], grade) },
        answered: s.answered + 1,
        correct: s.correct + (grade >= 3 ? 1 : 0),
        xp: s.xp + (grade === 0 ? 1 : grade === 3 ? 7 : 10),
        ...bumpStreak(s.lastActiveDay, s.streakDays),
      }));
    },
    finishSession(quizKey, pct) {
      set((s) => ({ best: { ...s.best, [quizKey]: Math.max(s.best[quizKey] ?? 0, pct) } }));
    },
    recordKrillion(kind, id, res) {
      set((s) => ({
        ...(kind === 'daily'
          ? { krillionDaily: { ...s.krillionDaily, [id]: res } }
          : { krillionPacks: { ...s.krillionPacks, [id]: res } }),
        xp: s.xp + Math.round(res.score / 10),
        ...bumpStreak(s.lastActiveDay, s.streakDays),
      }));
    },
    /** Give XP / streak credit for games that don't use SRS cards (Atlas Duel, Country Hop…). */
    addXp(n) {
      set((s) => ({ xp: s.xp + n, ...bumpStreak(s.lastActiveDay, s.streakDays) }));
    },
    updateSettings(p) {
      set((s) => ({ settings: { ...s.settings, ...p } }));
    },
    exportData() {
      const out = {};
      for (const k of PERSISTED_KEYS) out[k] = state[k];
      return JSON.stringify({ app: 'geoquest', exportedAt: new Date().toISOString(), data: out }, null, 2);
    },
    importData(json) {
      try {
        const parsed = JSON.parse(json);
        if (parsed?.app !== 'geoquest' || typeof parsed.data !== 'object') return false;
        const patch = {};
        for (const k of PERSISTED_KEYS) if (k in parsed.data) patch[k] = parsed.data[k];
        set(patch);
        return true;
      } catch {
        return false;
      }
    },
    resetAll() {
      set({ ...initial(), settings: state.settings });
    },
  };
}

export const store = createStore();
