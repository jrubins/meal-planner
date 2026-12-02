import { describe, expect, it } from 'vitest';
import { withinTime } from './cook-time';

const meal = (averageMinutes: number | null) => ({
  cookTime:
    averageMinutes === null
      ? null
      : {
          averageMinutes,
          fewestMinutes: averageMinutes,
          mostMinutes: averageMinutes,
          timesLogged: 1,
        },
});

describe('withinTime', () => {
  it('keeps every meal without a limit', () => {
    expect(withinTime(meal(null), null)).toBe(true);
    expect(withinTime(meal(90), null)).toBe(true);
  });

  it('keeps meals that usually take at most the limit, and none without a logged time', () => {
    expect(withinTime(meal(30), 30)).toBe(true);
    expect(withinTime(meal(31), 30)).toBe(false);
    expect(withinTime(meal(null), 30)).toBe(false);
  });
});
