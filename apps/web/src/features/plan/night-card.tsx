import type { HouseholdMember, Night, Suggestion, VoteValue } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import {
  ArrowLeftRight,
  ListPlus,
  NotebookPen,
  Shuffle,
  Sparkles,
  Timer,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { MealThumb } from '@/features/meals/meal-thumb';
import { dinnerTimesLabel, lastHad, monthDay, weekdayName } from '@/lib/format';
import { DinnerTimesDialog, type DinnerTimes } from './dinner-times-dialog';
import { OptionRow } from './option-row';

export interface NightActions {
  onPlan: () => void;
  onAddOptions: () => void;
  onShuffle: () => void;
  /** Moves this night's plan to another night (swapping if that one has a plan too). */
  onMove: () => void;
  onClearDinner: () => void;
  onVote: (optionId: number, vote: VoteValue | 'none') => void;
  onChoose: (optionId: number) => void;
  onRemoveOption: (optionId: number) => void;
  onUseSuggestion: () => void;
  onProposeSuggestion: () => void;
  onDismissSuggestion: () => void;
  /** Logs the night's prep and cooking times (null removes one). */
  onLogTimes: (times: DinnerTimes) => Promise<unknown>;
}

interface NightCardProps extends NightActions {
  night: Night;
  today: string;
  me: string;
  members: HouseholdMember[];
  /** A shuffled meal to consider for this night; undefined when not shuffling. */
  suggestion?: Suggestion | null;
}

/**
 * One night of the week: its dinner, the options being voted on, and ways to plan it.
 *
 * It lays itself out by its own width (a container query), not the screen's. As a full-width
 * row (desktop) it's three columns: the day, what's planned, and the actions, so the week
 * reads as an agenda whose rows line up however much each night holds. At phone width it
 * stacks, with the actions along the bottom; very narrow, it goes compact (photo on top,
 * icon-only actions).
 */
export function NightCard({ night, today, me, members, suggestion, ...actions }: NightCardProps) {
  const isToday = night.date === today;
  const isPast = night.date < today;
  const dinner = night.dinner;
  const headingId = `night-${night.date}`;
  const hasPlan = dinner !== null || night.options.length > 0;
  const [loggingTime, setLoggingTime] = useState(false);
  // Once the night has come, how long the meal took can be logged.
  const canLogTime = Boolean(dinner?.meal) && night.date <= today;
  const logged = dinner !== null && (dinner.prepSpeed !== null || dinner.cookSpeed !== null);

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'bg-card @container rounded-xl border p-4 shadow-xs',
        isToday && 'border-primary/50 ring-primary/15 ring-4',
        isPast && !isToday && 'opacity-75',
      )}
    >
      <div className="flex h-full flex-col gap-3 @3xl:grid @3xl:grid-cols-[8rem_minmax(0,1fr)_auto] @3xl:items-start @3xl:gap-x-6">
        <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1 @3xl:flex-col @3xl:items-start @3xl:gap-y-0.5">
          <h2 id={headingId} className="text-lg font-semibold">
            {weekdayName(night.date)}
          </h2>
          <span className="text-muted-foreground text-sm">{monthDay(night.date)}</span>
          {isToday ? (
            <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-xs font-medium">
              Tonight
            </span>
          ) : null}
          {/* On a stacked card (phones), moving and clearing are icons in the top-right
              corner; in a desktop row they're labelled among the other actions. */}
          {hasPlan ? (
            <span className="-my-1 -mr-2 ml-auto flex self-center @3xl:hidden">
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground size-8"
                title="Move to another night"
                aria-label={`Move ${weekdayName(night.date)}’s plan to another night`}
                onClick={actions.onMove}
              >
                <ArrowLeftRight />
              </Button>
              {dinner ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground size-8"
                  title="Clear"
                  aria-label={`Clear ${weekdayName(night.date)}’s dinner`}
                  onClick={actions.onClearDinner}
                >
                  <X />
                </Button>
              ) : null}
            </span>
          ) : null}
        </header>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {dinner ? (
            <div className="flex flex-col gap-3 @xs:flex-row @xs:items-center @xs:gap-4">
              {dinner.meal ? (
                // The photo opens the meal too; the name is the link keyboards and screen
                // readers use, so this one is skipped by both.
                <Link
                  to="/meals/$mealId"
                  params={{ mealId: dinner.meal.id }}
                  tabIndex={-1}
                  aria-hidden
                  className="shrink-0"
                >
                  <MealThumb
                    path={dinner.meal.coverPhotoPath}
                    className="aspect-[4/3] w-full @xs:aspect-auto @xs:size-20 @3xl:size-16"
                  />
                </Link>
              ) : (
                // A night with only a note ("eating out"): a note icon where the photo goes,
                // so rows still line up. Very narrow cards skip it.
                <div
                  aria-hidden
                  className="bg-secondary text-muted-foreground hidden size-20 shrink-0 items-center justify-center rounded-lg @xs:flex @3xl:size-16"
                >
                  <NotebookPen className="size-6" strokeWidth={1.5} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                {dinner.meal ? (
                  <p className="text-base leading-snug font-semibold break-words @xs:text-lg @md:text-xl">
                    <Link
                      to="/meals/$mealId"
                      params={{ mealId: dinner.meal.id }}
                      className="decoration-2 underline-offset-4 hover:underline"
                    >
                      {dinner.meal.name}
                    </Link>
                  </p>
                ) : null}
                {dinner.note ? (
                  <p
                    className={cn(
                      dinner.meal
                        ? 'text-muted-foreground text-sm'
                        : 'text-base font-semibold @xs:text-lg @md:text-xl',
                    )}
                  >
                    {dinner.note}
                  </p>
                ) : null}
                {dinner.meal && dinner.meal.tags.length > 0 ? (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {dinner.meal.tags.join(' · ')}
                  </p>
                ) : null}
                {canLogTime ? (
                  <Button
                    variant={logged ? 'ghost' : 'outline'}
                    size="sm"
                    className={cn('mt-2 h-7 px-2 text-xs', logged && 'text-muted-foreground -ml-2')}
                    aria-label={
                      logged
                        ? `${dinnerTimesLabel(dinner.prepSpeed, dinner.cookSpeed)}: change ${weekdayName(night.date)}’s times`
                        : `How long did it take? Log ${weekdayName(night.date)}’s times`
                    }
                    onClick={() => setLoggingTime(true)}
                  >
                    <Timer />
                    {logged
                      ? dinnerTimesLabel(dinner.prepSpeed, dinner.cookSpeed)
                      : 'How long did it take?'}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : night.options.length > 0 ? (
            <p className="text-muted-foreground text-sm">
              <span className="italic">Not decided yet</span> ·{' '}
              {night.options.length === 1
                ? '1 option to vote on'
                : `${night.options.length} options to vote on`}
            </p>
          ) : (
            // In a board row this panel fills the card's spare height, so an empty night reads
            // as deliberately empty rather than as a short card.
            <p className="text-muted-foreground flex min-h-16 flex-1 items-center justify-center rounded-lg border border-dashed px-2 text-center text-sm italic @xs:min-h-0 @xs:flex-none @xs:justify-start @xs:border-0 @xs:px-0 @xs:text-left">
              Nothing planned yet
            </p>
          )}

          {night.options.length > 0 ? (
            <div>
              {/* Without a dinner, the line above already introduces them. */}
              {dinner ? (
                <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
                  Options
                </h3>
              ) : (
                <h3 className="sr-only">Options</h3>
              )}
              <ul className="-mx-2 space-y-0.5 @3xl:max-w-lg">
                {night.options.map((option) => (
                  <OptionRow
                    key={option.id}
                    option={option}
                    me={me}
                    members={members}
                    onVote={(vote) => actions.onVote(option.id, vote)}
                    onChoose={() => actions.onChoose(option.id)}
                    onRemove={() => actions.onRemoveOption(option.id)}
                  />
                ))}
              </ul>
            </div>
          ) : null}

          {suggestion !== undefined ? (
            <div
              className="border-primary/30 bg-primary/5 rounded-lg border border-dashed p-3"
              role="status"
            >
              {suggestion ? (
                <div className="flex flex-wrap items-center gap-3">
                  <MealThumb path={suggestion.meal.coverPhotoPath} className="size-12" />
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-xs">How about…</p>
                    <p className="leading-snug font-semibold break-words">
                      <Link
                        to="/meals/$mealId"
                        params={{ mealId: suggestion.meal.id }}
                        className="underline-offset-4 hover:underline"
                      >
                        {suggestion.meal.name}
                      </Link>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {lastHad(suggestion.lastEatenOn, today)}
                      {suggestion.speed !== null ? ` · usually ${suggestion.speed}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" onClick={actions.onUseSuggestion}>
                      Plan it
                    </Button>
                    <Button size="sm" variant="outline" onClick={actions.onProposeSuggestion}>
                      Add as option
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label="Another suggestion"
                      onClick={actions.onShuffle}
                    >
                      <Shuffle />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label="Close suggestion"
                      onClick={actions.onDismissSuggestion}
                    >
                      <X />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    No more ideas: every meal is already in this week.
                  </span>
                  <Button size="sm" variant="ghost" onClick={actions.onDismissSuggestion}>
                    Close
                  </Button>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="-mx-2 mt-auto flex flex-wrap gap-0.5 border-t pt-2 @3xl:-my-1 @3xl:mx-0 @3xl:flex-nowrap @3xl:border-0 @3xl:pt-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={actions.onPlan}
            title={dinner ? 'Change' : 'Plan'}
            aria-label={`${dinner ? 'Change' : 'Plan'} ${weekdayName(night.date)}’s dinner`}
          >
            <UtensilsCrossed />
            <span className="hidden @xs:inline">{dinner ? 'Change' : 'Plan'}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={actions.onAddOptions}
            title="Options"
            aria-label={`Add options for ${weekdayName(night.date)}`}
          >
            <ListPlus />
            <span className="hidden @xs:inline">Options</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={actions.onShuffle}
            title="Shuffle"
            aria-label={`Shuffle a meal for ${weekdayName(night.date)}`}
          >
            <Sparkles />
            <span className="hidden @xs:inline">Shuffle</span>
          </Button>
          {hasPlan ? (
            <Button
              variant="ghost"
              size="sm"
              className="hidden @3xl:inline-flex"
              onClick={actions.onMove}
              title="Move to another night"
              aria-label={`Move ${weekdayName(night.date)}’s plan to another night`}
            >
              <ArrowLeftRight />
              Move
            </Button>
          ) : null}
          {dinner ? (
            <Button
              variant="ghost"
              size="sm"
              // Labelled beside the other actions in a row; on a stacked card it's the ✕ in
              // the card's top-right corner instead.
              className="text-muted-foreground hidden @3xl:inline-flex"
              onClick={actions.onClearDinner}
              title="Clear"
              aria-label={`Clear ${weekdayName(night.date)}’s dinner`}
            >
              <X />
              Clear
            </Button>
          ) : null}
        </div>
      </div>
      {loggingTime && canLogTime && dinner?.meal ? (
        <DinnerTimesDialog
          open={loggingTime}
          onOpenChange={setLoggingTime}
          mealName={dinner.meal.name}
          nightLabel={weekdayName(night.date)}
          current={{
            prepSpeed: dinner.prepSpeed,
            cookSpeed: dinner.cookSpeed,
            prepMinutes: dinner.prepMinutes,
            cookMinutes: dinner.cookMinutes,
          }}
          onSave={actions.onLogTimes}
        />
      ) : null}
    </section>
  );
}
