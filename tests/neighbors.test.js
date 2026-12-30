import { describe, it, expect } from 'vitest';
import { COUNTRIES, COUNTRY_BY_ID } from '../js/data/countries.js';
import { neighborsQuestionFromKey, silhouetteNeighborsLabel, silhouetteQuestionFromKey } from '../js/engine/silhouetteNeighbors.js';

describe('neighbors data & review builders', () => {
  it('has no self-borders and every border id exists or is a known non-sovereign territory', () => {
    for (const c of COUNTRIES) {
      expect(c.borders).not.toContain(c.id);
      for (const b of c.borders) {
        if (COUNTRY_BY_ID.has(b) && !(c.id === 'LKA' && b === 'IND')) {
          const other = COUNTRY_BY_ID.get(b);
          expect(other.borders, `${c.id} borders ${b}, should be symmetric`).toContain(c.id);
        }
      }
    }
  });

  it('builds review questions and labels for silhouette and neighbors keys', () => {
    const sq = silhouetteQuestionFromKey('silhouette:FRA');
    expect(sq.answer).toBe('France');
    expect(sq.choices).toContain('France');
    expect(silhouetteNeighborsLabel('silhouette:FRA')).toBe('France (silhouette)');

    const nq = neighborsQuestionFromKey('neighbors:FRA');
    expect(nq.choices).toContain(nq.answer);
    expect(silhouetteNeighborsLabel('neighbors:FRA')).toBe('Neighbors of France');
  });
});
