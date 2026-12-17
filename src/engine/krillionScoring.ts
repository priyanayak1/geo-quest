import { K_PROMPTS, type KPrompt } from '../data/krillion';
import { seeded, shuffle } from './srs';

export const K_ROUND_SIZE = 7;
export const K_SECONDS = 25;

export type KTier = 'Plankton' | 'Shrimp' | 'Squid' | 'Deep Cut' | 'One in a Krillion';

export const K_TIER_META: Record<KTier, { emoji: string; color: string }> = {
  Plankton: { emoji: '🦠', color: '#94a3b8' },
  Shrimp: { emoji: '🦐', color: '#fb7185' },
  Squid: { emoji: '🦑', color: '#a855f7' },
  'Deep Cut': { emoji: '🐙', color: '#2563eb' },
  'One in a Krillion': { emoji: '🐋', color: '#f59e0b' },
};

/**
 * Points for an answer within a prompt. Fame is made relative to the prompt's own answers
 * so the most obvious answer always scores low and the most obscure scores high.
 */
export function scoreAnswer(prompt: KPrompt, index: number): number {
  const fames = prompt.answers.map((a) => a.fame);
  const max = Math.max(...fames);
  const min = Math.min(...fames);
  const f = prompt.answers[index].fame;
  const rel = max === min ? 0.5 : (f - min) / (max - min); // 1 = most famous
  // Blend relative and absolute fame so tiny lists still feel fair.
  const fame = 0.7 * rel + 0.3 * (f / 100);
  const pts = Math.round(100 * Math.pow(1 - fame, 1.3));
  return Math.max(1, Math.min(100, pts));
}

export function tierOf(points: number): KTier {
  if (points >= 100) return 'One in a Krillion';
  if (points >= 75) return 'Deep Cut';
  if (points >= 40) return 'Squid';
  if (points >= 15) return 'Shrimp';
  return 'Plankton';
}

/** Is this answer the single rarest valid answer for the prompt? Those get bumped to 100. */
export function isRarest(prompt: KPrompt, index: number): boolean {
  const f = prompt.answers[index].fame;
  return prompt.answers.every((a, i) => i === index || a.fame > f);
}

export function finalPoints(prompt: KPrompt, index: number): number {
  return isRarest(prompt, index) ? 100 : Math.min(99, scoreAnswer(prompt, index));
}

/** Date key in US Eastern time (Daily Dive resets at midnight ET). */
export function easternDateKey(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Pick a round with a good mix of categories. */
function pickRound(rand: () => number): KPrompt[] {
  const pool = shuffle(K_PROMPTS, rand);
  const chosen: KPrompt[] = [];
  const perCat: Record<string, number> = {};
  for (const p of pool) {
    if ((perCat[p.category] ?? 0) >= 2) continue;
    chosen.push(p);
    perCat[p.category] = (perCat[p.category] ?? 0) + 1;
    if (chosen.length === K_ROUND_SIZE) break;
  }
  return chosen;
}

export function dailyRound(dateKey = easternDateKey()): KPrompt[] {
  return pickRound(seeded(hash('daily-' + dateKey)));
}

export function packRound(pack: number): KPrompt[] {
  return pickRound(seeded(hash('pack-' + pack)));
}

export const K_PACK_COUNT = 30;
