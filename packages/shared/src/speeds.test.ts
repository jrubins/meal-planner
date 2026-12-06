import { describe, expect, it } from 'vitest';
import { estimateMinutes, mealSpeed, speedOf, suitsPace } from './speeds.ts';

describe('speeds', () => {
  it('puts minutes into speeds by part', () => {
    expect([0, 10, 11, 25, 26].map((m) => speedOf('prep', m))).toEqual([
      'none',
      'quick',
      'medium',
      'medium',
      'long',
    ]);
    expect([0, 20, 21, 45, 46].map((m) => speedOf('cook', m))).toEqual([
      'quick',
      'quick',
      'medium',
      'medium',
      'long',
    ]);
  });

  it('estimates minutes from exact times first, else from the speed', () => {
    expect(estimateMinutes('prep', 'long', 50)).toBe(50);
    expect(estimateMinutes('prep', 'none', null)).toBe(0);
    expect(estimateMinutes('prep', 'medium', null)).toBe(15);
    expect(estimateMinutes('cook', 'long', null)).toBe(60);
    expect(estimateMinutes('cook', null, null)).toBeNull();
  });

  it('typical minutes fall back into their own speed', () => {
    for (const speed of ['none', 'quick', 'medium', 'long'] as const) {
      expect(speedOf('prep', estimateMinutes('prep', speed, null) ?? -1)).toBe(speed);
    }
    for (const speed of ['quick', 'medium', 'long'] as const) {
      expect(speedOf('cook', estimateMinutes('cook', speed, null) ?? -1)).toBe(speed);
    }
  });

  it('rates a meal by its slowest part', () => {
    expect(mealSpeed('none', 'quick')).toBe('quick');
    expect(mealSpeed('quick', null)).toBe('quick');
    expect(mealSpeed('medium', 'quick')).toBe('medium');
    expect(mealSpeed('quick', 'long')).toBe('long');
  });

  it('matches meals to a pace, leaving out ones never timed', () => {
    expect(suitsPace('medium', undefined)).toBe(true);
    expect(suitsPace(null, undefined)).toBe(true);
    expect(suitsPace(null, 'not_long')).toBe(false);
    expect(suitsPace('quick', 'quick')).toBe(true);
    expect(suitsPace('medium', 'quick')).toBe(false);
    expect(suitsPace('medium', 'not_long')).toBe(true);
    expect(suitsPace('long', 'not_long')).toBe(false);
  });
});
