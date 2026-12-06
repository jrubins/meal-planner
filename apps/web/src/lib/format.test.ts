import { describe, expect, it } from 'vitest';
import {
  lastEaten,
  memberName,
  monthDay,
  weekdayName,
  weekRange,
  minutesLabel,
  dinnerTimesLabel,
} from './format';

describe('date formatting', () => {
  it('formats a night without shifting it by time zone', () => {
    expect(weekdayName('2026-11-24')).toBe('Tuesday');
    expect(monthDay('2026-11-24')).toBe('Nov 24');
  });

  it('formats a week range', () => {
    expect(weekRange('2026-11-23', '2026-11-29')).toBe('Nov 23 – 29');
    expect(weekRange('2026-11-30', '2026-12-06')).toBe('Nov 30 – Dec 6');
  });

  it('says how long ago a meal was eaten', () => {
    expect(lastEaten(null, '2026-11-24')).toBe('never');
    expect(lastEaten('2026-11-23', '2026-11-24')).toBe('yesterday');
    expect(lastEaten('2026-11-14', '2026-11-24')).toBe('10 days ago');
    expect(lastEaten('2026-10-20', '2026-11-24')).toBe('5 weeks ago');
  });

  it('names members', () => {
    expect(memberName({ userId: 'a', displayName: 'Sam' }, 'b')).toBe('Sam');
    expect(memberName({ userId: 'a', displayName: null }, 'a')).toBe('You');
    expect(memberName({ userId: 'b', displayName: null }, 'a')).toBe('Partner');
  });
});

describe('minutesLabel', () => {
  it('reads like a recipe time', () => {
    expect(minutesLabel(45)).toBe('45 min');
    expect(minutesLabel(60)).toBe('1 hr');
    expect(minutesLabel(75)).toBe('1 hr 15 min');
    expect(minutesLabel(120)).toBe('2 hr');
  });
});

describe('dinnerTimesLabel', () => {
  it('names the speeds that are logged', () => {
    expect(dinnerTimesLabel('quick', 'long')).toBe('Quick prep · Long cook');
    expect(dinnerTimesLabel('none', 'medium')).toBe('No prep · Medium cook');
    expect(dinnerTimesLabel(null, 'quick')).toBe('Quick cook');
    expect(dinnerTimesLabel('long', null)).toBe('Long prep');
    expect(dinnerTimesLabel(null, null)).toBe('');
  });
});
