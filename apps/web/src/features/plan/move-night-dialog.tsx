import type { Night } from '@app/shared';
import { cn } from 'cn';
import { ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { monthDay, weekdayName } from '@/lib/format';

interface MoveNightDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The night being moved. */
  night: Night;
  /** The week's nights to choose from (the night itself is left out). */
  nights: Night[];
  today: string;
  /** Swaps the two nights' plans. */
  onMove: (other: string) => Promise<unknown>;
}

/** What a night holds, in a few words: its dinner, its options, or nothing. */
function planSummary(night: Night): string {
  if (night.dinner?.meal) return night.dinner.meal.name;
  if (night.dinner?.note) return night.dinner.note;
  if (night.options.length > 0) {
    return night.options.length === 1
      ? '1 option to vote on'
      : `${night.options.length} options to vote on`;
  }
  return 'Nothing planned';
}

const isEmpty = (night: Night) => !night.dinner && night.options.length === 0;

/**
 * Moves a night's plan (dinner and options) to another night of the week. If that night
 * has a plan too, the two swap.
 */
export function MoveNightDialog({
  open,
  onOpenChange,
  night,
  nights,
  today,
  onMove,
}: MoveNightDialogProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const others = nights.filter((n) => n.date !== night.date);

  async function move(other: string) {
    setBusy(other);
    setError(null);
    try {
      await onMove(other);
      onOpenChange(false);
    } catch {
      setError('Couldn’t move it. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Move {weekdayName(night.date)}’s plan</DialogTitle>
          <DialogDescription>
            {planSummary(night)}. Pick a night: if it has a plan too, the two swap.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-1" aria-label="Nights">
          {others.map((other) => {
            const empty = isEmpty(other);
            const day = weekdayName(other.date);
            return (
              <li key={other.date}>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void move(other.date)}
                  className={cn(
                    'hover:bg-secondary flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left disabled:opacity-60',
                    other.date < today && 'opacity-75',
                  )}
                >
                  <span className="w-20 shrink-0">
                    <span className="block text-sm font-semibold">{day}</span>
                    <span className="text-muted-foreground block text-xs">
                      {monthDay(other.date)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'min-w-0 flex-1 text-sm break-words',
                      empty && 'text-muted-foreground italic',
                    )}
                  >
                    {planSummary(other)}
                  </span>
                  <span className="text-primary flex shrink-0 items-center gap-1 text-xs font-medium">
                    {busy === other.date ? (
                      'Moving…'
                    ) : empty ? (
                      'Move here'
                    ) : (
                      <>
                        <ArrowLeftRight className="size-3.5" aria-hidden />
                        Swap
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
