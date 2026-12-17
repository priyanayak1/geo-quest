import { useCallback, useState } from 'react';
import type { Question } from '../engine/quizBuilder';
import { pickSession, type Order } from '../engine/srs';
import { useProgress } from '../store/progressStore';

/** Holds the active quiz session for a page: build → pick (spaced repetition) → run → restart. */
export function useSession() {
  const [session, setSession] = useState<{ questions: Question[]; id: number } | null>(null);

  const start = useCallback((all: Question[], size: number, order: Order, onlyKeys?: string[]) => {
    const cards = useProgress.getState().cards;
    const pool = onlyKeys ? all.filter((q) => onlyKeys.includes(q.key)) : all;
    const picked = onlyKeys ? pool : pickSession(pool, (q) => q.key, cards, size, order);
    setSession({ questions: picked, id: Date.now() });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const stop = useCallback(() => setSession(null), []);
  return { session, start, stop };
}
