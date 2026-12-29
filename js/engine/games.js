import { COUNTRIES, COUNTRY_BY_ID, acceptedNames, fameOf } from '../data/countries.js';
import { matchAmong, normalize } from './fuzzy.js';

/** ---------- Atlas (country word-chain) ---------- */

export const ATLAS_SECONDS = 180;
export const ATLAS_CAPITAL_BONUS = 30;
export const ATLAS_MAX_STRIKES = 3;
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const letters = (name) => normalize(name).replace(/[^a-z]/g, '').toUpperCase();
export const firstLetter = (c) => letters(c.name)[0];

export const COUNTRIES_BY_LETTER = Object.fromEntries(
  ALPHABET.map((l) => [l, COUNTRIES.filter((c) => firstLetter(c) === l)]),
);

export function unusedFor(letter, used) {
  return (COUNTRIES_BY_LETTER[letter] ?? []).filter((c) => !used.has(c.id));
}

/**
 * Letter the next player must use: last letter of the previous country, or — if every
 * country with that letter is taken — the second-to-last letter, and so on.
 * If no letter of the previous name has unused countries, the next player gets a free
 * pick of any remaining country (`free: true`). Returns null only when every country is used.
 */
export function requiredLetter(prev, used) {
  if (!prev) return { letter: '*', depth: 0 };
  const ls = letters(prev.name);
  const tried = new Set();
  let depth = 0;
  for (let i = ls.length - 1; i >= 0; i--) {
    const l = ls[i];
    if (tried.has(l)) continue;
    tried.add(l);
    if (unusedFor(l, used).length > 0) return { letter: l, depth };
    depth++;
  }
  return COUNTRIES.some((c) => !used.has(c.id)) ? { letter: '*', depth, free: true } : null;
}

export function turnPoints(secondsLeft, hinted, capital) {
  const base = 10 + Math.round((90 * Math.max(0, secondsLeft)) / ATLAS_SECONDS);
  const total = base + (capital ? ATLAS_CAPITAL_BONUS : 0);
  return hinted ? Math.round(total / 2) : total;
}

const ALL_OPTS = COUNTRIES.map((c) => ({ name: c.name, aliases: c.aliases }));

export function checkAtlasGuess(text, letter, used) {
  const m = matchAmong(text, ALL_OPTS);
  if (m.index < 0) return { ok: false, reason: 'unknown' };
  const country = COUNTRIES[m.index];
  if (used.has(country.id)) return { ok: false, reason: 'used', country };
  if (letter !== '*') {
    const typedFirst = letters(text)[0];
    const aliasOk = typedFirst === letter && acceptedNames(country).some((n) => letters(n)[0] === letter);
    if (firstLetter(country) !== letter && !aliasOk) return { ok: false, reason: 'letter', country };
  }
  return { ok: true, country };
}

/** How many options the opponent will have after `c` is played. */
function optionsAfter(c, used) {
  const u = new Set(used).add(c.id);
  const req = requiredLetter(c, u);
  if (!req) return 0;
  return req.free ? COUNTRIES.length - u.size : unusedFor(req.letter, u).length;
}

export function botPick(letter, used, level, rand = Math.random) {
  const pool = letter === '*' ? COUNTRIES.filter((c) => !used.has(c.id)) : unusedFor(letter, used);
  if (!pool.length) return null;
  if (level === 'easy') {
    const famous = pool.filter((c) => fameOf(c) >= 45);
    const src = famous.length && rand() < 0.8 ? famous : pool;
    return src[Math.floor(rand() * src.length)];
  }
  if (level === 'medium') {
    const sorted = [...pool].sort((a, b) => fameOf(b) - fameOf(a));
    return sorted[Math.floor(rand() * Math.min(4, sorted.length))];
  }
  const scored = pool.map((c) => ({ c, n: optionsAfter(c, used) + rand() * 0.5 }));
  scored.sort((a, b) => a.n - b.n);
  return scored[0].c;
}

export const BOT_PROFILE = {
  easy: { think: [40, 120], capital: 0.4, name: 'Pebble', emoji: '🐢' },
  medium: { think: [20, 70], capital: 0.7, name: 'Compass', emoji: '🦊' },
  hard: { think: [6, 35], capital: 0.95, name: 'Atlas-9000', emoji: '🤖' },
};

/** A hint target: a valid country for the letter, preferring well-known ones. */
export function hintTarget(letter, used, rand = Math.random) {
  const pool = (letter === '*' ? COUNTRIES.filter((c) => !used.has(c.id)) : unusedFor(letter, used)).sort((a, b) => fameOf(b) - fameOf(a));
  if (!pool.length) return null;
  return pool[Math.floor(rand() * Math.min(3, pool.length))];
}

/** ---------- Country Hop (shortest land path) ---------- */

/** Mutual land borders only. */
export const BORDER_GRAPH = new Map(
  COUNTRIES.map((c) => [c.id, c.borders.filter((b) => COUNTRY_BY_ID.get(b)?.borders.includes(c.id))]),
);

export function bfs(start, allowed) {
  const dist = new Map([[start, 0]]);
  const q = [start];
  while (q.length) {
    const v = q.shift();
    for (const n of BORDER_GRAPH.get(v) ?? []) {
      if (dist.has(n) || (allowed && !allowed.has(n))) continue;
      dist.set(n, dist.get(v) + 1);
      q.push(n);
    }
  }
  return dist;
}

/** A shortest path from a to b (inclusive), optionally restricted to `allowed`, preferring `prefer` nodes. */
export function shortestPath(a, b, allowed, prefer) {
  const fromB = bfs(b, allowed);
  if (!fromB.has(a)) return null;
  const path = [a];
  let cur = a;
  while (cur !== b) {
    const d = fromB.get(cur);
    const nexts = (BORDER_GRAPH.get(cur) ?? []).filter((n) => fromB.get(n) === d - 1);
    nexts.sort((x, y) => Number(prefer?.has(y) ?? 0) - Number(prefer?.has(x) ?? 0));
    cur = nexts[0];
    path.push(cur);
  }
  return path;
}
const HOP_RANGE = { easy: [2, 3], medium: [4, 4], hard: [5, 6] }; // edges

export function makeHop(level, rand = Math.random) {
  const [lo, hi] = HOP_RANGE[level];
  const candidates = COUNTRIES.filter((c) => (BORDER_GRAPH.get(c.id)?.length ?? 0) > 0);
  for (let tries = 0; tries < 500; tries++) {
    const s = candidates[Math.floor(rand() * candidates.length)];
    const d = bfs(s.id);
    const ends = [...d.entries()].filter(([, v]) => v >= lo && v <= hi).map(([k]) => k);
    if (!ends.length) continue;
    const e = ends[Math.floor(rand() * ends.length)];
    // Prefer well-known endpoints so the puzzle is approachable
    if (fameOf(s) < 30 && rand() < 0.6) continue;
    return { start: s.id, end: e, distance: d.get(e), optimal: shortestPath(s.id, e), distFromStart: d, distFromEnd: bfs(e) };
  }
  // Fallback: France → Poland
  return { start: 'FRA', end: 'POL', distance: 2, optimal: ['FRA', 'DEU', 'POL'], distFromStart: bfs('FRA'), distFromEnd: bfs('POL') };
}

export function hopQuality(p, id) {
  const a = p.distFromStart.get(id);
  const b = p.distFromEnd.get(id);
  if (a === undefined || b === undefined) return 'off';
  if (a + b === p.distance) return 'perfect';
  if (a + b <= p.distance + 2) return 'near';
  return 'off';
}

/** Returns the player's connected path if their guesses link start to end. */
export function hopSolved(p, guesses) {
  const allowed = new Set([p.start, p.end, ...guesses]);
  return shortestPath(p.start, p.end, allowed);
}

export function hopScore(p, guessCount) {
  const extra = Math.max(0, guessCount - (p.distance - 1));
  return Math.max(0, 100 - extra * 10);
}

export const hopMaxGuesses = (p) => p.distance - 1 + 5;

export function matchCountry(text) {
  const m = matchAmong(text, ALL_OPTS);
  return m.index >= 0 ? COUNTRIES[m.index] : null;
}
