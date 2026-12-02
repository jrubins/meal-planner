import { MinutesSchema, type LogDinnerTimes } from '@app/shared';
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
import { Label } from '@/components/ui/label';
import { minutesLabel } from '@/lib/format';

/** The usual answers, one tap each; anything else goes in the minutes field. */
const PREP_PRESETS = [0, 5, 10, 15, 20, 30] as const;
const COOK_PRESETS = [10, 15, 20, 30, 45, 60] as const;

interface DinnerTimesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mealName: string;
  /** e.g. "Tuesday": the night being logged. */
  nightLabel: string;
  /** The times logged already, if any. */
  prepMinutes: number | null;
  cookMinutes: number | null;
  /** Saves both times (null for one left empty, or to remove it). */
  onSave: (times: Required<LogDinnerTimes>) => Promise<unknown>;
}

const toField = (minutes: number | null) => (minutes === null ? '' : String(minutes));

/**
 * "How long did it take?": logs a night's prep and cooking times separately (either or
 * both), which build the meal's averages.
 */
export function DinnerTimesDialog({
  open,
  onOpenChange,
  mealName,
  nightLabel,
  prepMinutes,
  cookMinutes,
  onSave,
}: DinnerTimesDialogProps) {
  const [prep, setPrep] = useState(toField(prepMinutes));
  const [cook, setCook] = useState(toField(cookMinutes));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const logged = prepMinutes !== null || cookMinutes !== null;

  async function save(times: Required<LogDinnerTimes>) {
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

  /** A field's minutes, null when empty, or an error message. */
  function parse(value: string, name: string): number | null | string {
    if (value.trim() === '') return null;
    const parsed = MinutesSchema.safeParse(Number(value));
    return parsed.success
      ? parsed.data
      : `${name}: ${parsed.error.issues[0]?.message ?? 'Invalid'}`;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const prepValue = parse(prep, 'Prep');
    const cookValue = parse(cook, 'Cooking');
    if (typeof prepValue === 'string' || typeof cookValue === 'string') {
      setError(typeof prepValue === 'string' ? prepValue : String(cookValue));
      return;
    }
    if (prepValue === null && cookValue === null) {
      setError('Enter the prep time, the cooking time, or both');
      return;
    }
    setError(null);
    void save({ prepMinutes: prepValue, cookMinutes: cookValue });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setPrep(toField(prepMinutes));
          setCook(toField(cookMinutes));
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>How long did it take?</DialogTitle>
          <DialogDescription>
            {mealName} on {nightLabel}. Fill in either or both: they’re averaged with the other
            times you make it.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" noValidate onSubmit={submit}>
          <TimeField
            label="Prep"
            hint="Chopping, marinating, getting ready"
            presets={PREP_PRESETS}
            value={prep}
            onChange={(value) => {
              setPrep(value);
              setError(null);
            }}
          />
          <TimeField
            label="Cooking"
            hint="On the stove or in the oven"
            presets={COOK_PRESETS}
            value={cook}
            onChange={(value) => {
              setCook(value);
              setError(null);
            }}
          />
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
                onClick={() => void save({ prepMinutes: null, cookMinutes: null })}
              >
                Remove times
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save times'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One kind of time: a row of common answers and an exact-minutes field. */
function TimeField({
  label,
  hint,
  presets,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  presets: readonly number[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">
        {label} <span className="text-muted-foreground font-normal">· {hint}</span>
      </legend>
      <div className="grid grid-cols-3 gap-2">
        {presets.map((preset) => {
          const name = preset === 0 ? 'None' : minutesLabel(preset);
          return (
            <Button
              key={preset}
              type="button"
              size="sm"
              variant={value === String(preset) ? 'default' : 'outline'}
              aria-pressed={value === String(preset)}
              aria-label={`${label}: ${name}`}
              onClick={() => onChange(value === String(preset) ? '' : String(preset))}
            >
              {name}
            </Button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={id} className="text-muted-foreground shrink-0 text-xs font-normal">
          Or exactly
        </Label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={600}
          placeholder="minutes"
          aria-label={`${label} minutes`}
          className="h-8 w-28"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </fieldset>
  );
}
