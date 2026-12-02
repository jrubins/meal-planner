import { cn } from 'cn';
import { Timer } from 'lucide-react';
import { minutesLabel } from '@/lib/format';

/** The "how long" limits offered, in minutes. */
const LIMITS = [30, 45, 60] as const;

interface TimeFilterProps {
  /** At most this many minutes on average, or null for any time. */
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}

/**
 * Narrows meals to ones that usually take at most N minutes (by their logged cook times),
 * for when you're short on time. Meals with no time logged don't match a limit.
 */
export function TimeFilter({ value, onChange, className }: TimeFilterProps) {
  const choices: { label: string; minutes: number | null }[] = [
    { label: 'Any time', minutes: null },
    ...LIMITS.map((minutes) => ({ label: `Up to ${minutesLabel(minutes)}`, minutes })),
  ];
  return (
    <div
      role="group"
      aria-label="How long it takes"
      className={cn('flex flex-wrap items-center gap-1.5', className)}
    >
      <Timer className="text-muted-foreground size-4" aria-hidden />
      {choices.map(({ label, minutes }) => (
        <button
          key={label}
          type="button"
          aria-pressed={value === minutes}
          onClick={() => onChange(minutes)}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            value === minutes
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-card hover:bg-secondary',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
