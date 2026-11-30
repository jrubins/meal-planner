import type { DinnerOption, HouseholdMember, VoteValue } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, ThumbsDown, ThumbsUp, X } from 'lucide-react';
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

/** One proposed meal for a night: everyone's votes, my thumbs up/down, and pick/remove. */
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
                {vote.value === 'up' ? (
                  <ThumbsUp className="text-vote-up size-3" aria-label="likes it" />
                ) : (
                  <ThumbsDown className="text-vote-down size-3" aria-label="doesn’t" />
                )}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <div className="col-start-2 -ml-2 flex items-center gap-0.5 @xl:ml-auto @xl:shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'size-8',
            myVote === 'up' && 'bg-vote-up/15 text-vote-up hover:bg-vote-up/25 hover:text-vote-up',
          )}
          aria-label={`Thumbs up for ${option.meal.name}`}
          aria-pressed={myVote === 'up'}
          onClick={() => onVote(myVote === 'up' ? 'none' : 'up')}
        >
          <ThumbsUp className={cn(myVote === 'up' && 'fill-current')} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'size-8',
            myVote === 'down' &&
              'bg-vote-down/15 text-vote-down hover:bg-vote-down/25 hover:text-vote-down',
          )}
          aria-label={`Thumbs down for ${option.meal.name}`}
          aria-pressed={myVote === 'down'}
          onClick={() => onVote(myVote === 'down' ? 'none' : 'down')}
        >
          <ThumbsDown className={cn(myVote === 'down' && 'fill-current')} />
        </Button>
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
