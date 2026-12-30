import { describe, it, expect } from 'vitest';
import { compassDirection, formatArea, haversineKm, initialBearing, proximityPercent } from '../js/engine/geoMath.js';

describe('geoMath', () => {
  it('computes accurate great-circle distance (Paris to London ~344 km)', () => {
    const paris = [48.8566, 2.3522];
    const london = [51.5074, -0.1278];
    const km = haversineKm(paris, london);
    expect(km).toBeGreaterThan(330);
    expect(km).toBeLessThan(360);
    expect(haversineKm(paris, paris)).toBe(0);
  });

  it('computes cardinal compass bearings and arrows', () => {
    expect(compassDirection([0, 0], [10, 0])).toEqual({ label: 'N', arrow: '↑' });
    expect(compassDirection([0, 0], [0, 10])).toEqual({ label: 'E', arrow: '→' });
    expect(compassDirection([0, 0], [-10, 0])).toEqual({ label: 'S', arrow: '↓' });
    expect(compassDirection([0, 0], [0, -10])).toEqual({ label: 'W', arrow: '←' });
    const b = initialBearing([0, 0], [10, 10]);
    expect(b).toBeGreaterThan(30);
    expect(b).toBeLessThan(60);
  });

  it('bounds proximity percent between 0 and 100', () => {
    expect(proximityPercent(0)).toBe(100);
    expect(proximityPercent(10000)).toBe(50);
    expect(proximityPercent(20000)).toBe(0);
    expect(proximityPercent(25000)).toBe(0);
    expect(formatArea(1234)).toBe('1,234 km²');
  });
});
