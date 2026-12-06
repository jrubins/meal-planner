import type { MealTiming } from '@app/shared';
import { Timer } from 'lucide-react';
import { minutesLabel } from '@/lib/format';

/** "quick prep and medium cooking", "no prep and quick cooking", "long cooking". */
function partsLabel(timing: MealTiming): string {
  const prep = timing.prep
    ? timing.prep.speed === 'none'
      ? 'no prep'
      : `${timing.prep.speed} prep`
    : null;
  const cooking = timing.cooking ? `${timing.cooking.speed} cooking` : null;
  return [prep, cooking].filter(Boolean).join(' and ');
}

/**
 * How long a meal usually takes: prep and cooking speeds, then about how long in all,
 * from the times logged on the week. A hint to log them when it's been made but never timed.
 */
export function MealTimingSummary({
  timing,
  timesEaten,
}: {
  timing: MealTiming | null;
  timesEaten: number;
}) {
  if (!timing) {
    if (timesEaten === 0) return null;
    return (
      <p className="text-muted-foreground mt-1 flex items-start gap-1.5 text-sm">
        <Timer className="mt-0.5 size-4 shrink-0" aria-hidden />
        Not timed yet: after you make it, tap “How long did it take?” on the week.
      </p>
    );
  }
  const timesLogged = Math.max(timing.prep?.timesLogged ?? 0, timing.cooking?.timesLogged ?? 0);
  return (
    <div className="mt-1 flex items-start gap-1.5 text-sm">
      <Timer className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p>
          Usually <span className="font-medium">{partsLabel(timing)}</span>
        </p>
        <p className="text-muted-foreground">
          About <span className="whitespace-nowrap">{minutesLabel(timing.totalMinutes)}</span> in
          all · timed {timesLogged === 1 ? 'once' : `${timesLogged} times`}
        </p>
      </div>
    </div>
  );
}
