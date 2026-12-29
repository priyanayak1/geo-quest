import { describe, expect, it } from 'vitest';
import { createStore, hydrate, serialize, STORAGE_KEY } from '../js/store/progress.js';

function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), dump: () => m };
}

// Shape written by the old React/zustand app (persist middleware, name 'geoquest-v1', version 1).
const OLD_SNAPSHOT = JSON.stringify({
  state: {
    version: 1,
    cards: { 'capital:FRA': { ease: 2.5, interval: 6, reps: 2, due: 1, lapses: 0, lastGrade: 5, seen: 2 } },
    xp: 123, answered: 20, correct: 17, streakDays: 4, lastActiveDay: '2026-12-20',
    best: { 'capitals:world:mcq': 90 },
    krillionDaily: { '2026-12-20': { score: 800, answers: [] } },
    krillionPacks: {},
    settings: { theme: 'dark', sound: false },
  },
  version: 1,
});

describe('progress store', () => {
  it('hydrates the old zustand snapshot without losing data', () => {
    const s = hydrate(OLD_SNAPSHOT);
    expect(s.xp).toBe(123);
    expect(s.streakDays).toBe(4);
    expect(s.cards['capital:FRA'].reps).toBe(2);
    expect(s.best['capitals:world:mcq']).toBe(90);
    expect(s.settings.theme).toBe('dark');
    expect(s.settings.sound).toBe(false);
    expect(s.settings.sessionSize).toBe(15); // new default filled in
  });

  it('falls back to defaults on missing or corrupt data', () => {
    expect(hydrate(null).xp).toBe(0);
    expect(hydrate('{not json').cards).toEqual({});
  });

  it('round-trips through serialize in the zustand-compatible format', () => {
    const parsed = JSON.parse(serialize(hydrate(OLD_SNAPSHOT)));
    expect(parsed.version).toBe(1);
    expect(parsed.state.xp).toBe(123);
    expect(hydrate(serialize(hydrate(OLD_SNAPSHOT)))).toEqual(hydrate(OLD_SNAPSHOT));
  });

  it('persists answers and notifies subscribers', () => {
    const storage = fakeStorage({ [STORAGE_KEY]: OLD_SNAPSHOT });
    const store = createStore(storage);
    let calls = 0;
    store.subscribe(() => calls++);
    store.recordAnswer('capital:DEU', 5);
    expect(calls).toBe(1);
    expect(store.state.answered).toBe(21);
    expect(store.state.xp).toBe(133);
    const saved = hydrate(storage.getItem(STORAGE_KEY));
    expect(saved.cards['capital:DEU']).toBeTruthy();
    expect(saved.cards['capital:FRA'].reps).toBe(2);
  });

  it('exports and imports progress', () => {
    const a = createStore(fakeStorage({ [STORAGE_KEY]: OLD_SNAPSHOT }));
    const b = createStore(fakeStorage());
    expect(b.importData(a.exportData())).toBe(true);
    expect(b.state.xp).toBe(123);
    expect(b.importData('{"app":"other"}')).toBe(false);
  });
});
