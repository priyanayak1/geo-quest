import { describe, expect, it } from 'vitest';
import { WORLD_LANDMARKS } from '../js/data/worldFeatures.js';
import { labelForKey, landmarkItems, landmarkQuestion, questionFromKey } from '../js/engine/quizBuilder.js';

describe('Landmarks & Wonders quiz mode', () => {
  it('has 26 unique landmarks including 8 World Wonders and El Morro', () => {
    expect(WORLD_LANDMARKS.length).toBe(26);
    expect(new Set(WORLD_LANDMARKS.map((l) => l.id)).size).toBe(26);
    expect(landmarkItems('wonders').length).toBe(8);
    expect(WORLD_LANDMARKS.some((l) => l.id === 'el-morro' && l.countryLabel === 'Puerto Rico')).toBe(true);
  });

  it('builds click, mcq, and type questions with landmark:<id> SRS keys', () => {
    const pool = landmarkItems('all');
    const machu = pool.find((l) => l.id === 'machu-picchu');
    const clickQ = landmarkQuestion(machu, pool, 'click', { showClues: true });
    expect(clickQ.key).toBe('landmark:machu-picchu');
    expect(clickQ.mode).toBe('click');
    expect(clickQ.clue).toBe(machu.clue);
    expect(clickQ.visual.kind).toBe('overlay');
    expect(clickQ.visual.overlayKind).toBe('landmark');

    const mcqQ = landmarkQuestion(machu, pool, 'mcq', { showClues: false });
    expect(mcqQ.key).toBe('landmark:machu-picchu');
    expect(mcqQ.clue).toBeUndefined();
    expect(mcqQ.choices).toHaveLength(4);
    expect(mcqQ.choices).toContain('Peru');

    const vic = pool.find((l) => l.id === 'victoria-falls');
    const typeQ = landmarkQuestion(vic, pool, 'type');
    expect(typeQ.accepted).toContain('Zambia');
    expect(typeQ.accepted).toContain('Zimbabwe');
  });

  it('round-trips landmark:<id> keys in Review and Progress labels', () => {
    const q = questionFromKey('landmark:petra');
    expect(q).not.toBeNull();
    expect(q.key).toBe('landmark:petra');
    expect(q.answer).toBe('Jordan');
    expect(labelForKey('landmark:petra')).toBe('Petra');
  });
});
