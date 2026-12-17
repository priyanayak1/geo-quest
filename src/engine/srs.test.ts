import { describe, expect, it } from 'vitest';
import { review, pickSession, newCard, isMastered, DAY, type Card } from './srs';
import { scoreAnswer, finalPoints, tierOf, dailyRound, packRound, K_ROUND_SIZE } from './krillionScoring';
import { K_PROMPT_BY_ID } from '../data/krillion';

describe('srs', () => {
  it('grows intervals on correct answers', () => {
    let c: Card | undefined;
    const t = 0;
    c = review(c, 5, t);
    expect(c.interval).toBe(1);
    c = review(c, 5, t);
    expect(c.interval).toBe(3);
    c = review(c, 5, t);
    expect(c.interval).toBeGreaterThan(6);
  });
  it('resets on a lapse and brings the card back soon', () => {
    let c = review(review(review(undefined, 5, 0), 5, 0), 5, 0);
    c = review(c, 0, 1000);
    expect(c.interval).toBe(0);
    expect(c.reps).toBe(0);
    expect(c.lapses).toBe(1);
    expect(c.due).toBeLessThan(1000 + DAY);
  });
  it('detects mastery', () => {
    expect(isMastered({ ...newCard(), interval: 30 })).toBe(true);
    expect(isMastered(undefined)).toBe(false);
  });
  it('orders due cards first, then new, then later', () => {
    const now = 10 * DAY;
    const cards: Record<string, Card> = {
      a: { ...newCard(), seen: 3, correct: 1, due: now - 1, interval: 1 },
      b: { ...newCard(), seen: 3, correct: 3, due: now + 5 * DAY, interval: 10 },
    };
    const out = pickSession(['a', 'b', 'c'], (x) => x, cards, 3, 'smart', now);
    expect(out).toEqual(['a', 'c', 'b']);
  });
});

describe('krillion scoring', () => {
  const p = K_PROMPT_BY_ID.get('river-danube')!;
  const idx = (n: string) => p.answers.findIndex((a) => a.name === n);
  it('scores obscure answers higher than obvious ones', () => {
    expect(scoreAnswer(p, idx('Moldova'))).toBeGreaterThan(scoreAnswer(p, idx('Germany')));
    expect(tierOf(finalPoints(p, idx('Germany')))).toMatch(/Plankton|Shrimp/);
  });
  it('gives 100 to the rarest answer', () => {
    const rarest = p.answers.reduce((m, a, i) => (a.fame < p.answers[m].fame ? i : m), 0);
    expect(finalPoints(p, rarest)).toBe(100);
    expect(tierOf(100)).toBe('One in a Krillion');
  });
  it('points stay in 1..100', () => {
    for (const prompt of K_PROMPT_BY_ID.values()) {
      prompt.answers.forEach((_, i) => {
        const pts = finalPoints(prompt, i);
        expect(pts).toBeGreaterThanOrEqual(1);
        expect(pts).toBeLessThanOrEqual(100);
      });
    }
  });
  it('daily round is deterministic per date and has 7 prompts', () => {
    expect(dailyRound('2026-12-16').map((x) => x.id)).toEqual(dailyRound('2026-12-16').map((x) => x.id));
    expect(dailyRound('2026-12-16')).toHaveLength(K_ROUND_SIZE);
    expect(packRound(3)).toHaveLength(K_ROUND_SIZE);
  });
});
