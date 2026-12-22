import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { review, type Card, type Order } from '../engine/srs';

export interface KRoundResult {
  score: number;
  answers: { promptId: string; answer: string | null; points: number }[];
  at: number;
}

export interface Settings {
  theme: 'light' | 'dark';
  sound: boolean;
  autoSpeak?: boolean;
  sessionSize: number;
  order: Order;
}

interface ProgressState {
  version: number;
  cards: Record<string, Card>;
  xp: number;
  answered: number;
  correct: number;
  streakDays: number;
  lastActiveDay: string | null;
  best: Record<string, number>;
  krillionDaily: Record<string, KRoundResult>;
  krillionPacks: Record<number, KRoundResult>;
  settings: Settings;

  recordAnswer: (key: string, grade: 0 | 3 | 4 | 5) => void;
  finishSession: (quizKey: string, pct: number) => void;
  recordKrillion: (kind: 'daily' | 'pack', id: string | number, res: KRoundResult) => void;
  updateSettings: (s: Partial<Settings>) => void;
  importData: (json: string) => boolean;
  exportData: () => string;
  resetAll: () => void;
}

const localDay = (d = new Date()) => d.toLocaleDateString('en-CA');

function bumpStreak(lastActiveDay: string | null, streakDays: number) {
  const today = localDay();
  if (lastActiveDay === today) return { lastActiveDay, streakDays };
  const yesterday = localDay(new Date(Date.now() - 86400000));
  return { lastActiveDay: today, streakDays: lastActiveDay === yesterday ? streakDays + 1 : 1 };
}

const initial = {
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
  settings: { theme: 'light', sound: true, autoSpeak: false, sessionSize: 15, order: 'smart' } as Settings,
};

const PERSISTED_KEYS = Object.keys(initial) as (keyof typeof initial)[];

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...initial,
      recordAnswer: (key, grade) =>
        set((s) => ({
          cards: { ...s.cards, [key]: review(s.cards[key], grade) },
          answered: s.answered + 1,
          correct: s.correct + (grade >= 3 ? 1 : 0),
          xp: s.xp + (grade === 0 ? 1 : grade === 3 ? 7 : 10),
          ...bumpStreak(s.lastActiveDay, s.streakDays),
        })),
      finishSession: (quizKey, pct) => set((s) => ({ best: { ...s.best, [quizKey]: Math.max(s.best[quizKey] ?? 0, pct) } })),
      recordKrillion: (kind, id, res) =>
        set((s) => ({
          ...(kind === 'daily'
            ? { krillionDaily: { ...s.krillionDaily, [id as string]: res } }
            : { krillionPacks: { ...s.krillionPacks, [id as number]: res } }),
          xp: s.xp + Math.round(res.score / 10),
          ...bumpStreak(s.lastActiveDay, s.streakDays),
        })),
      updateSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      exportData: () => {
        const s = get();
        const out: Record<string, unknown> = {};
        for (const k of PERSISTED_KEYS) out[k] = s[k];
        return JSON.stringify({ app: 'geoquest', exportedAt: new Date().toISOString(), data: out }, null, 2);
      },
      importData: (json) => {
        try {
          const parsed = JSON.parse(json);
          if (parsed?.app !== 'geoquest' || typeof parsed.data !== 'object') return false;
          const patch: Record<string, unknown> = {};
          for (const k of PERSISTED_KEYS) if (k in parsed.data) patch[k] = parsed.data[k];
          set(patch as Partial<ProgressState>);
          return true;
        } catch {
          return false;
        }
      },
      resetAll: () => set({ ...initial, settings: get().settings }),
    }),
    {
      name: 'geoquest-v1',
      version: 1,
      partialize: (s) => Object.fromEntries(PERSISTED_KEYS.map((k) => [k, s[k]])) as Partial<ProgressState>,
    },
  ),
);
