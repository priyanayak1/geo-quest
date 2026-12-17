/**
 * Misspelling-tolerant answer matching.
 *
 * A typed guess is accepted when it is within an edit-distance budget (based on
 * answer length) of one of the accepted spellings, *and* it is not at least as
 * close to some other known place (so "Niger" never counts as "Nigeria").
 */

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bb'`]/g, '')
    .replace(/\bst\.?\s/g, 'saint ')
    .replace(/\bmt\.?\s/g, 'mount ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/^the\s+/, '')
    .replace(/\s+(river|city)$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Optimal-string-alignment Damerau–Levenshtein distance. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/** How many typos we forgive for an answer of this (normalized) length. */
export function typoBudget(len: number): number {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 12) return 2;
  return 3;
}

export type MatchStatus = 'exact' | 'close' | 'wrong';

export interface MatchResult {
  status: MatchStatus;
  /** The canonical (display) answer when matched. */
  canonical?: string;
  distance?: number;
}

function bestDistance(guess: string, spellings: string[]): number {
  let best = Infinity;
  for (const s of spellings) {
    const n = normalize(s);
    if (!n) continue;
    best = Math.min(best, editDistance(guess, n));
    // also allow the guess to match a spelling with the spaces removed ("newdelhi")
    best = Math.min(best, editDistance(guess.replace(/ /g, ''), n.replace(/ /g, '')));
  }
  return best;
}

/**
 * @param guess        what the player typed
 * @param accepted     spellings that count as correct; accepted[0] is the display name
 * @param competitors  spellings of *other* places that could be confused with it
 */
export function matchAnswer(guess: string, accepted: string[], competitors: string[] = []): MatchResult {
  const g = normalize(guess);
  if (!g) return { status: 'wrong' };
  const canonical = accepted[0];
  if (accepted.some((a) => normalize(a) === g)) return { status: 'exact', canonical, distance: 0 };

  // Best distance among spellings whose own typo budget allows the guess.
  let dist = Infinity;
  for (const a of accepted) {
    const n = normalize(a);
    if (!n) continue;
    const d = bestDistance(g, [a]);
    if (d <= typoBudget(n.length)) dist = Math.min(dist, d);
  }
  if (dist === Infinity) return { status: 'wrong' };

  const competitorSet = competitors.filter((c) => !accepted.includes(c));
  if (competitorSet.length && bestDistance(g, competitorSet) <= dist) return { status: 'wrong' };

  return { status: 'close', canonical, distance: dist };
}

/**
 * Find which option (if any) in a list the guess refers to. Used by Krillion where many
 * answers are valid. Returns the index of the best option, or -1.
 */
export function matchAmong(guess: string, options: { name: string; aliases: string[] }[], competitors: string[] = []): { index: number; status: MatchStatus } {
  const g = normalize(guess);
  if (!g) return { index: -1, status: 'wrong' };
  let bestIdx = -1;
  let bestDist = Infinity;
  options.forEach((o, i) => {
    const d = bestDistance(g, [o.name, ...o.aliases]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  });
  if (bestIdx < 0) return { index: -1, status: 'wrong' };
  const o = options[bestIdx];
  const res = matchAnswer(guess, [o.name, ...o.aliases], [
    ...competitors,
    ...options.filter((_, i) => i !== bestIdx).flatMap((x) => [x.name, ...x.aliases]),
  ]);
  if (res.status === 'wrong') return { index: -1, status: 'wrong' };
  return { index: bestIdx, status: res.status };
}
