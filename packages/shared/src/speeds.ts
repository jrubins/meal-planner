import { z } from 'zod';

// How long a dinner took, as the household remembers it: each part quick, medium or long
// (prep can also be none), with exact minutes optional. Averages need minutes, so a speed
// stands in for its typical time when none were given, and minutes fall into a speed.

/** Prep speed: "none" (nothing to prep), "quick", "medium" or "long". */
export const PrepSpeedSchema = z.enum(['none', 'quick', 'medium', 'long']);
export type PrepSpeed = z.infer<typeof PrepSpeedSchema>;

/** Cooking speed: "quick", "medium" or "long". */
export const CookSpeedSchema = z.enum(['quick', 'medium', 'long']);
export type CookSpeed = z.infer<typeof CookSpeedSchema>;

export type TimePart = 'prep' | 'cook';

/** The longest time (in minutes) each speed covers; anything over medium's is long. */
export const SPEED_LIMITS = {
  prep: { quick: 10, medium: 25 },
  cook: { quick: 20, medium: 45 },
} as const satisfies Record<TimePart, { quick: number; medium: number }>;

/** The minutes a speed stands for when no exact time was given. */
export const TYPICAL_MINUTES = {
  prep: { none: 0, quick: 5, medium: 15, long: 35 },
  cook: { quick: 15, medium: 30, long: 60 },
} as const;

/** The speed a number of minutes falls into: 0 minutes of prep is none. */
export function speedOf(part: 'prep', minutes: number): PrepSpeed;
export function speedOf(part: 'cook', minutes: number): CookSpeed;
export function speedOf(part: TimePart, minutes: number): PrepSpeed;
export function speedOf(part: TimePart, minutes: number): PrepSpeed {
  if (part === 'prep' && minutes === 0) return 'none';
  const limits = SPEED_LIMITS[part];
  if (minutes <= limits.quick) return 'quick';
  return minutes <= limits.medium ? 'medium' : 'long';
}

/** A dinner's estimate for one part: its exact minutes, else its speed's typical minutes. */
export function estimateMinutes(
  part: TimePart,
  speed: PrepSpeed | null,
  minutes: number | null,
): number | null {
  if (minutes !== null) return minutes;
  if (speed === null) return null;
  return part === 'prep'
    ? TYPICAL_MINUTES.prep[speed]
    : TYPICAL_MINUTES.cook[speed === 'none' ? 'quick' : speed];
}

/** How quick a whole meal is, from its parts. */
export const MealSpeedSchema = z.enum(['quick', 'medium', 'long']);
export type MealSpeed = z.infer<typeof MealSpeedSchema>;

/**
 * A meal's overall speed: long if either part usually is, quick if every part logged is
 * quick (or no prep), medium otherwise.
 */
export function mealSpeed(prep: PrepSpeed | null, cook: CookSpeed | null): MealSpeed {
  const parts = [prep, cook].filter((speed) => speed !== null);
  if (parts.includes('long')) return 'long';
  return parts.every((speed) => speed === 'quick' || speed === 'none') ? 'quick' : 'medium';
}

/** "quick": quick meals only. "not_long": anything that isn't long. */
export const PaceSchema = z.enum(['quick', 'not_long']);
export type Pace = z.infer<typeof PaceSchema>;

/** Whether a meal of this speed (null: never timed) suits the pace asked for. */
export function suitsPace(speed: MealSpeed | null, pace: Pace | undefined): boolean {
  if (pace === undefined) return true;
  if (speed === null) return false;
  return pace === 'quick' ? speed === 'quick' : speed !== 'long';
}
