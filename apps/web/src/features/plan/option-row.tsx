import type { DinnerOption, HouseholdMember, VoteValue } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MealThumb } from '@/features/meals/meal-thumb';
import { memberName } from '@/lib/format';

interface OptionRowProps {
  option: DinnerOption;
  me: string;
  members: HouseholdMember[];
  onVote: (vote: VoteValue | 'none') => void;
  onChoose: () => void;
  onRemove: () => void;
}

/** The three votes: their face, name, and how the button looks when it's mine. */
const FACE = {
  yay: { emoji: '😋', label: 'Yay', pressed: 'bg-vote-up/15 hover:bg-vote-up/25' },
  maybe: { emoji: '🤔', label: 'Thinking about it', pressed: 'bg-secondary hover:bg-secondary' },
  // Not a no, just not this time: a neutral tint rather than red.
  later: { emoji: '📅', label: 'Later date', pressed: 'bg-primary/10 hover:bg-primary/15' },
} satisfies Record<VoteValue, { emoji: string; label: string; pressed: string }>;

/** Button order, best to worst. */
const FACES = (['yay', 'maybe', 'later'] as const).map((value) => ({ value, ...FACE[value] }));

/** One proposed meal for a night: everyone's votes, my yay / thinking / later, and pick/remove. */
export function OptionRow({ option, me, members, onVote, onChoose, onRemove }: OptionRowProps) {
  const myVote = option.votes.find((v) => v.userId === me)?.value;
  const others = option.votes.filter((v) => v.userId !== me);
  const name = (userId: string) => {
    const member = members.find((m) => m.userId === userId);
    return member ? memberName(member, me) : 'Someone';
  };

  return (
    <li
      className={cn(
        // On a phone-width card: the photo, then the full name with the buttons beneath it, so
        // every option looks the same however long its name. In a wide row (desktop): one line.
        'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 rounded-lg px-2 py-1.5 @xl:flex @xl:items-center',
        option.chosen && 'bg-accent text-accent-foreground',
      )}
    >
      <MealThumb path={option.meal.coverPhotoPath} className="row-span-2 size-9" />
      <div className="min-w-0 self-center @xl:flex-1">
        <p className="text-sm leading-snug font-medium break-words">
          <Link
            to="/meals/$mealId"
            params={{ mealId: option.meal.id }}
            className="underline-offset-4 hover:underline"
          >
            {option.meal.name}
          </Link>
          {option.chosen ? <span className="sr-only"> (chosen)</span> : null}
        </p>
        {others.length > 0 ? (
          <p className="text-muted-foreground flex flex-wrap gap-x-2 text-xs">
            {others.map((vote) => (
              <span key={vote.userId} className="inline-flex items-center gap-1">
                {name(vote.userId)}
                <span role="img" aria-label={FACE[vote.value].label.toLowerCase()}>
                  {FACE[vote.value].emoji}
                </span>
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <div className="col-start-2 -ml-2 flex items-center gap-0.5 @xl:ml-auto @xl:shrink-0">
        {FACES.map(({ value, emoji, label, pressed }) => (
          <Button
            key={value}
            variant="ghost"
            size="icon"
            className={cn(
              'size-8 text-lg',
              myVote === value
                ? pressed
                : 'opacity-60 grayscale hover:opacity-100 hover:grayscale-0',
            )}
            aria-label={`${label} for ${option.meal.name}`}
            aria-pressed={myVote === value}
            onClick={() => onVote(myVote === value ? 'none' : value)}
          >
            <span aria-hidden>{emoji}</span>
          </Button>
        ))}
        {option.chosen ? (
          <span className="text-accent-foreground inline-flex h-8 items-center gap-1 px-2 text-xs font-medium">
            <Check className="size-3.5" aria-hidden />
            Picked
          </span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            aria-label={`Pick ${option.meal.name}`}
            onClick={onChoose}
          >
            Pick
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-8"
          aria-label={`Remove option ${option.meal.name}`}
          onClick={onRemove}
        >
          <X />
        </Button>
      </div>
    </li>
  );
}
