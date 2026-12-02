/** Whether a meal usually takes at most `limit` minutes (any meal, without a limit). */
export function withinTime(
  meal: { cookTime: { averageMinutes: number } | null },
  limit: number | null,
): boolean {
  return limit === null || (meal.cookTime !== null && meal.cookTime.averageMinutes <= limit);
}
