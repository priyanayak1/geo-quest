/**
 * Spaced repetition (SM-2 style). Each fact the player learns is a "card".
 * Wrong answers bring a card back soon; right answers push it further out.
 */

export interface Card {
  ease: number; // ease factor, >= 1.3
  interval: number; // days until next review
  reps: number; // consecutive correct reviews
  due: number; // epoch ms
  lapses: number;
  lastSeen: number;
  seen: number;
  correct: number;
}

export const DAY = 24 * 60 * 60 * 1000;
export const MASTERED_DAYS = 21;

export function newCard(now = Date.now()): Card {
  return { ease: 2.5, interval: 0, reps: 0, due: now, lapses: 0, lastSeen: 0, seen: 0, correct: 0 };
}

/** grade: 0 = wrong, 3 = right but shaky (typo / slow), 4 = right, 5 = easy */
export function review(card: Card | undefined, grade: 0 | 3 | 4 | 5, now = Date.now()): Card {
  const c = { ...(card ?? newCard(now)) };
  c.seen += 1;
  c.lastSeen = now;
  if (grade < 3) {
    c.reps = 0;
    c.lapses += 1;
    c.interval = 0;
    c.ease = Math.max(1.3, c.ease - 0.2);
    c.due = now + 60 * 1000; // see again in about a minute (same session)
    return c;
  }
  c.correct += 1;
  c.reps += 1;
  if (c.reps === 1) c.interval = 1;
  else if (c.reps === 2) c.interval = 3;
  else c.interval = Math.round(c.interval * c.ease);
  c.ease = Math.max(1.3, c.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  c.due = now + c.interval * DAY;
  return c;
}

/** Mastered: remembered correctly across spaced reviews until the next review is 3+ weeks away. */
export function isMastered(card?: Card): boolean {
  return !!card && card.interval >= MASTERED_DAYS;
}

/** Learned: answered correctly the last time it was asked (mastered cards count as learned too). */
export function isLearned(card?: Card): boolean {
  return !!card && card.reps >= 1;
}

/** 0..1 strength used for colouring progress maps. */
export function strength(card?: Card): number {
  if (!card || card.seen === 0) return 0;
  return Math.min(1, card.interval / MASTERED_DAYS) * 0.8 + (card.correct / card.seen) * 0.2;
}

export type Order = 'smart' | 'random' | 'alpha';

/**
 * Choose which items to ask in a session.
 * Smart order: due cards (weakest first) → new cards → refreshers.
 */
export function pickSession<T>(
  items: T[],
  keyOf: (t: T) => string,
  cards: Record<string, Card>,
  size: number,
  order: Order = 'smart',
  now = Date.now(),
  rand: () => number = Math.random,
): T[] {
  const shuffled = shuffle(items, rand);
  if (order === 'random') return shuffled.slice(0, size);
  if (order === 'alpha') return items.slice(0, size);

  const due: T[] = [];
  const fresh: T[] = [];
  const later: T[] = [];
  for (const it of shuffled) {
    const c = cards[keyOf(it)];
    if (!c || c.seen === 0) fresh.push(it);
    else if (c.due <= now) due.push(it);
    else later.push(it);
  }
  due.sort((a, b) => strength(cards[keyOf(a)]) - strength(cards[keyOf(b)]));
  later.sort((a, b) => cards[keyOf(a)].due - cards[keyOf(b)].due);
  return [...due, ...fresh, ...later].slice(0, size);
}

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Small deterministic PRNG (mulberry32) for daily puzzles. */
export function seeded(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
