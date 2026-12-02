import type { MealTiming, TimeStat } from '@app/shared';
import { Timer } from 'lucide-react';
import { minutesLabel } from '@/lib/format';

/** A time that never breaks across lines ("1 hr 5 min"). */
const Minutes = ({ minutes }: { minutes: number }) => (
  <span className="whitespace-nowrap">{minutesLabel(minutes)}</span>
);

function StatLine({ label, stat }: { label: string; stat: TimeStat | null }) {
  if (!stat) {
    return (
      <li>
        {label}: <span className="italic">not logged yet</span>
      </li>
    );
  }
  return (
    <li>
      {label}{' '}
      <span className="text-foreground font-medium">~{minutesLabel(stat.averageMinutes)}</span>
      {stat.timesLogged > 1 ? (
        <>
          {' ('}
          <Minutes minutes={stat.fewestMinutes} />
          {' – '}
          <Minutes minutes={stat.mostMinutes} />
          {`, logged ${stat.timesLogged} times)`}
        </>
      ) : (
        ' (logged once)'
      )}
    </li>
  );
}

/**
 * How long a meal usually takes: the total, then prep and cooking with their ranges, from
 * the times logged on the week. A hint to log one when it's been made but never timed.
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
        No times yet: log prep and cooking on the week after you make it.
      </p>
    );
  }
  return (
    <div className="mt-1 flex items-start gap-1.5 text-sm">
      <Timer className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p>
          Usually about <span className="font-medium">{minutesLabel(timing.totalMinutes)}</span> in
          all
        </p>
        <ul className="text-muted-foreground">
          <StatLine label="Prep" stat={timing.prep} />
          <StatLine label="Cooking" stat={timing.cooking} />
        </ul>
      </div>
    </div>
  );
}
