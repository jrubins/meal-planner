import type { Pace } from '@app/shared';
import { cn } from 'cn';
import { Timer } from 'lucide-react';

const CHOICES: { label: string; pace: Pace | null }[] = [
  { label: 'Any time', pace: null },
  { label: 'Quick meals', pace: 'quick' },
  { label: 'Not too long', pace: 'not_long' },
];

interface PaceFilterProps {
  /** Quick meals, meals that aren't long, or null for any. */
  value: Pace | null;
  onChange: (value: Pace | null) => void;
  className?: string;
}

/**
 * Narrows meals by how long they usually take, for when you're short on time: quick
 * meals (quick or no prep, and quick cooking), or anything that isn't long. Meals never
 * timed don't match either.
 */
export function PaceFilter({ value, onChange, className }: PaceFilterProps) {
  return (
    <div
      role="group"
      aria-label="How long it takes"
      className={cn('flex flex-wrap items-center gap-1.5', className)}
    >
      <Timer className="text-muted-foreground size-4" aria-hidden />
      {CHOICES.map(({ label, pace }) => (
        <button
          key={label}
          type="button"
          aria-pressed={value === pace}
          onClick={() => onChange(pace)}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            value === pace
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
