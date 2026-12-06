import {
  MinutesSchema,
  speedOf,
  type CookSpeed,
  type LogDinnerTimes,
  type PrepSpeed,
  type TimePart,
} from '@app/shared';
import { cn } from 'cn';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { speedName } from '@/lib/format';

const PREP_SPEEDS = ['none', 'quick', 'medium', 'long'] as const;
const COOK_SPEEDS = ['quick', 'medium', 'long'] as const;

/** What the household logs for a night: a speed for each part, and minutes if known. */
export type DinnerTimes = Required<LogDinnerTimes>;

interface DinnerTimesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mealName: string;
  /** e.g. "Tuesday": the night being logged. */
  nightLabel: string;
  /** What's logged already. */
  current: DinnerTimes;
  /** Saves the times (null for a part left empty, or to remove it). */
  onSave: (times: DinnerTimes) => Promise<unknown>;
}

const toField = (minutes: number | null) => (minutes === null ? '' : String(minutes));

/**
 * "How long did it take?": prep and cooking as quick, medium or long (prep can be none),
 * the way people remember them. Exact minutes are optional, and pick the speed they fall
 * into. Either part can be left out. It starts from what's logged, so mount it when
 * opening it (it never refreshes from `current` while open).
 */
export function DinnerTimesDialog({
  open,
  onOpenChange,
  mealName,
  nightLabel,
  current,
  onSave,
}: DinnerTimesDialogProps) {
  const [prepSpeed, setPrepSpeed] = useState(current.prepSpeed);
  const [cookSpeed, setCookSpeed] = useState(current.cookSpeed);
  const [prepMinutes, setPrepMinutes] = useState(toField(current.prepMinutes));
  const [cookMinutes, setCookMinutes] = useState(toField(current.cookMinutes));
  // Exact minutes logged before are shown straight away.
  const [showMinutes, setShowMinutes] = useState(
    current.prepMinutes !== null || current.cookMinutes !== null,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const minutesId = useId();
  const logged = current.prepSpeed !== null || current.cookSpeed !== null;

  async function save(times: DinnerTimes) {
    setSaving(true);
    try {
      await onSave(times);
      onOpenChange(false);
    } catch {
      setError('Couldn’t save the times. Try again.');
    } finally {
      setSaving(false);
    }
  }

  /** A minutes field's value: null when empty, or an error message. */
  function parse(value: string, name: string): number | null | string {
    if (value.trim() === '') return null;
    const parsed = MinutesSchema.safeParse(Number(value));
    return parsed.success
      ? parsed.data
      : `${name}: ${parsed.error.issues[0]?.message ?? 'Invalid'}`;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const prep = parse(prepMinutes, 'Prep minutes');
    const cook = parse(cookMinutes, 'Cooking minutes');
    if (typeof prep === 'string' || typeof cook === 'string') {
      setError(typeof prep === 'string' ? prep : String(cook));
      return;
    }
    if (prepSpeed === null && cookSpeed === null) {
      setError('Choose how long the prep, the cooking, or both took');
      return;
    }
    setError(null);
    void save({ prepSpeed, cookSpeed, prepMinutes: prep, cookMinutes: cook });
  }

  /** Typing minutes picks the speed they fall into. */
  function typeMinutes(part: TimePart, value: string) {
    const minutes = parse(value, '');
    if (part === 'prep') {
      setPrepMinutes(value);
      if (typeof minutes === 'number') setPrepSpeed(speedOf('prep', minutes));
    } else {
      setCookMinutes(value);
      if (typeof minutes === 'number') setCookSpeed(speedOf('cook', minutes));
    }
    setError(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>How long did it take?</DialogTitle>
          <DialogDescription>
            {mealName} on {nightLabel}. Pick what fits; either part can be left out.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" noValidate onSubmit={submit}>
          <SpeedChoice
            label="Prep"
            hint="Chopping, marinating, getting ready"
            speeds={PREP_SPEEDS}
            part="prep"
            value={prepSpeed}
            onChange={(speed: PrepSpeed | null) => {
              setPrepSpeed(speed);
              setPrepMinutes('');
              setError(null);
            }}
          />
          <SpeedChoice
            label="Cooking"
            hint="On the stove or in the oven"
            speeds={COOK_SPEEDS}
            part="cook"
            value={cookSpeed}
            onChange={(speed: CookSpeed | null) => {
              setCookSpeed(speed);
              setCookMinutes('');
              setError(null);
            }}
          />

          <div>
            <button
              type="button"
              aria-expanded={showMinutes}
              aria-controls={minutesId}
              onClick={() => setShowMinutes(!showMinutes)}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
            >
              Know the exact minutes?
              <ChevronDown
                className={cn('size-4 transition-transform', showMinutes && 'rotate-180')}
                aria-hidden
              />
            </button>
            {showMinutes ? (
              <div id={minutesId} className="mt-2 grid grid-cols-2 gap-3">
                {(
                  [
                    ['prep', 'Prep minutes', prepMinutes],
                    ['cook', 'Cooking minutes', cookMinutes],
                  ] as const
                ).map(([part, label, value]) => (
                  <label key={part} className="space-y-1 text-xs">
                    <span className="text-muted-foreground">{label}</span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={600}
                      placeholder="optional"
                      value={value}
                      onChange={(event) => typeMinutes(part, event.target.value)}
                    />
                  </label>
                ))}
              </div>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-between">
            {logged ? (
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground"
                disabled={saving}
                onClick={() =>
                  void save({
                    prepSpeed: null,
                    cookSpeed: null,
                    prepMinutes: null,
                    cookMinutes: null,
                  })
                }
              >
                Remove times
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One part's speeds as a row of big buttons; pressing the chosen one clears it. */
function SpeedChoice<S extends PrepSpeed>({
  label,
  hint,
  speeds,
  part,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  speeds: readonly S[];
  part: TimePart;
  value: S | null;
  onChange: (speed: S | null) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">
        {label} <span className="text-muted-foreground font-normal">· {hint}</span>
      </legend>
      <div className="grid grid-cols-4 gap-2">
        {speeds.map((speed, index) => (
          <Button
            key={speed}
            type="button"
            variant={value === speed ? 'default' : 'outline'}
            aria-pressed={value === speed}
            aria-label={`${label}: ${speedName(speed)}`}
            // Cooking has no "none": its speeds line up under prep's quick, medium and long.
            className={cn('h-10', part === 'cook' && index === 0 && 'col-start-2')}
            onClick={() => onChange(value === speed ? null : speed)}
          >
            {speedName(speed)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
