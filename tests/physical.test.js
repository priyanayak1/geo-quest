import { describe, expect, it } from 'vitest';
import { PHYSICAL_PACKS } from '../js/data/worldFeatures.js';
import { labelForKey, physicalItems, physicalQuestion, questionFromKey } from '../js/engine/quizBuilder.js';

describe('Physical Geography hub mode', () => {
  it('includes oceans/seas (22), mountain ranges (16), and deserts (14) with valid geometry', () => {
    expect(PHYSICAL_PACKS.map((p) => p.id)).toEqual(['oceans', 'mountains', 'deserts']);
    expect(physicalItems('oceans').items.length).toBe(22);
    expect(physicalItems('mountains').items.length).toBe(16);
    expect(physicalItems('deserts').items.length).toBe(14);
    for (const pack of PHYSICAL_PACKS) {
      expect(new Set(pack.items.map((x) => x.id)).size).toBe(pack.items.length);
      for (const it of pack.items) {
        expect(it.coords).toHaveLength(2);
        if (pack.kind === 'mountain') expect(it.line.length).toBeGreaterThanOrEqual(3);
        if (pack.kind === 'desert') expect(it.radius).toBeGreaterThan(0);
      }
    }
  });

  it('builds click, mcq, and type questions with phys:<kind>:<id> SRS keys', () => {
    const mountains = physicalItems('mountains');
    const andes = mountains.items.find((x) => x.id === 'andes');
    const clickQ = physicalQuestion(mountains, andes, 'click');
    expect(clickQ.key).toBe('phys:mountain:andes');
    expect(clickQ.mode).toBe('click');
    expect(clickQ.visual.kind).toBe('overlay');
    expect(clickQ.visual.overlayKind).toBe('mountain');
    expect(clickQ.visual.target).toBe('andes');

    const deserts = physicalItems('deserts');
    const sahara = deserts.items.find((x) => x.id === 'sahara');
    const mcqQ = physicalQuestion(deserts, sahara, 'mcq');
    expect(mcqQ.key).toBe('phys:desert:sahara');
    expect(mcqQ.choices).toHaveLength(4);
    expect(mcqQ.choices).toContain('Sahara Desert');
    expect(mcqQ.accepted).toContain('Sahara');
  });

  it('round-trips phys:<kind>:<id> keys in Review and Progress labels', () => {
    const q = questionFromKey('phys:water:caribbean');
    expect(q).not.toBeNull();
    expect(q.key).toBe('phys:water:caribbean');
    expect(q.answer).toBe('Caribbean Sea');
    expect(labelForKey('phys:water:caribbean')).toBe('Caribbean Sea');
    expect(labelForKey('phys:mountain:himalayas')).toBe('Himalayas');
    expect(labelForKey('phys:desert:atacama')).toBe('Atacama Desert');
  });
});
