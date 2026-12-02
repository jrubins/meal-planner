/** Whether a meal usually takes at most `limit` minutes in all (any meal, without a limit). */
export function withinTime(
  meal: { timing: { totalMinutes: number } | null },
  limit: number | null,
): boolean {
  return limit === null || (meal.timing !== null && meal.timing.totalMinutes <= limit);
}
