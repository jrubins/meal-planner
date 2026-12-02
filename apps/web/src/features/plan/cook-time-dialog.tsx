import { CookMinutesSchema } from '@app/shared';
import { useState, type FormEvent } from 'react';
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
const PRESETS = [15, 20, 30, 45, 60, 90] as const;

interface CookTimeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mealName: string;
  /** e.g. "Tuesday": the night being logged. */
  nightLabel: string;
  /** The time logged already, if any. */
  minutes: number | null;
  /** Saves the time, or removes it with null. */
  onSave: (minutes: number | null) => Promise<unknown>;
}

/** "How long did it take?": logs a night's cook time, which builds the meal's average. */
export function CookTimeDialog({
  open,
  onOpenChange,
  mealName,
  nightLabel,
  minutes,
  onSave,
}: CookTimeDialogProps) {
  const [value, setValue] = useState(minutes === null ? '' : String(minutes));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(next: number | null) {
    setSaving(true);
    try {
      await onSave(next);
      onOpenChange(false);
    } catch {
      setError('Couldn’t save the time. Try again.');
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = CookMinutesSchema.safeParse(Number(value));
    if (value.trim() === '' || !parsed.success) {
      setError(parsed.error?.issues[0]?.message ?? 'Enter the minutes it took');
      return;
    }
    setError(null);
    void save(parsed.data);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setValue(minutes === null ? '' : String(minutes));
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>How long did it take?</DialogTitle>
          <DialogDescription>
            {mealName} on {nightLabel}: prep and cooking. It’s averaged with the other times you
            make it.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={submit}>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Common times">
            {PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant={value === String(preset) ? 'default' : 'outline'}
                aria-pressed={value === String(preset)}
                onClick={() => {
                  setValue(String(preset));
                  setError(null);
                }}
              >
                {minutesLabel(preset)}
              </Button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cook-minutes">Or exactly, in minutes</Label>
            <Input
              id="cook-minutes"
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              placeholder="e.g. 35"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'cook-minutes-error' : undefined}
            />
            {error ? (
              <p id="cook-minutes-error" role="alert" className="text-destructive text-sm">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {minutes !== null ? (
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground"
                disabled={saving}
                onClick={() => void save(null)}
              >
                Remove time
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save time'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
