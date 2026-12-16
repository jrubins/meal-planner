import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import {
  CookSpeedSchema,
  PrepSpeedSchema,
  speedOf,
  type PrepSpeed,
  type TimePart,
  weekDates,
  type AddOptions,
  type DinnerOption,
  type LogDinnerTimes,
  type MealSummary,
  type Night,
  type SetDinner,
  type ShuffleWeekResult,
  type Suggestion,
  type SuggestMealsQuery,
  type Vote,
  type VoteValue,
  type Week,
} from '@app/shared';
import { HttpError, notFound } from '../../lib/http-error.ts';
import type { HouseholdContext, HouseholdService } from '../household/household.service.ts';
import type { MealsService } from '../meals/meals.service.ts';

/**
 * A stored vote: "yay", "maybe" or "later". Older votes were thumbs ("up", "down"), then
 * faces ("yum", "meh", "yuck"), and read as their nearest today.
 */
function toVoteValue(value: string): VoteValue {
  if (value === 'maybe' || value === 'meh') return 'maybe';
  if (value === 'later' || value === 'yuck' || value === 'down') return 'later';
  return 'yay';
}

/**
 * Options in the order the household wants them: fewest "later" first (one sinks a meal
 * below the ones nobody minds), then most "yay", then the order they were proposed.
 */
function byPreference(a: DinnerOption, b: DinnerOption): number {
  const count = (option: DinnerOption, value: VoteValue) =>
    option.votes.filter((v) => v.value === value).length;
  return count(a, 'later') - count(b, 'later') || count(b, 'yay') - count(a, 'yay');
}

/**
 * The weekly dinner plan: the chosen dinner for each night, options proposed for a night,
 * and members' votes on them. Every method takes the acting user's ID and only touches their
 * household's plan.
 */
/** A date no household plans for: one night's rows wait here during a swap. */
const PARKING_DATE = '1000-01-01';

/**
 * The new speed and minutes for one part of a dinner's time, or undefined to leave it.
 * Exact minutes set the speed (unless one is given too); a speed on its own keeps exact
 * minutes only if they still fall into it; a null speed removes the part.
 */
function partChange(
  part: TimePart,
  current: { speed: string | null; minutes: number | null },
  speed: PrepSpeed | null | undefined,
  minutes: number | null | undefined,
): { speed: PrepSpeed | null; minutes: number | null } | undefined {
  if (speed === undefined && minutes === undefined) return undefined;
  if (speed === null) return { speed: null, minutes: null };
  if (minutes !== undefined && minutes !== null) {
    return { speed: speed ?? speedOf(part, minutes), minutes };
  }
  if (minutes === null) {
    // Exact minutes removed: the part keeps its speed.
    const currentSpeed =
      PrepSpeedSchema.nullable().catch(null).parse(current.speed) ??
      (current.minutes === null ? null : speedOf(part, current.minutes));
    return { speed: speed ?? currentSpeed, minutes: null };
  }
  // Only a new speed: keep exact minutes if they still fall into it.
  const keep = current.minutes !== null && speedOf(part, current.minutes) === speed;
  return { speed: speed ?? null, minutes: keep ? current.minutes : null };
}

export function createPlanService(db: Db, households: HouseholdService, meals: MealsService) {
  const { Dinner: Dinners, DinnerOption: Options, OptionVote: Votes } = db.orm.public;

  /** The nights from `first` to `last` (inclusive), as the API shows them. */
  async function nights(household: HouseholdContext, dates: readonly string[]): Promise<Night[]> {
    const first = dates[0];
    const last = dates.at(-1);
    if (!first || !last) return [];

    const [dinners, options] = await Promise.all([
      Dinners.where({ householdId: household.id })
        .where((d) => d.date.gte(first))
        .where((d) => d.date.lte(last))
        .limit(dates.length)
        .all(),
      Options.where({ householdId: household.id })
        .where((o) => o.date.gte(first))
        .where((o) => o.date.lte(last))
        .include('votes', (votes) => votes.orderBy([(v) => v.createdAt.asc(), (v) => v.id.asc()]))
        .orderBy([(o) => o.createdAt.asc(), (o) => o.id.asc()])
        .limit(500)
        .all(),
    ]);
    const summaries = await meals.summaries(household.id, [
      ...dinners.flatMap((d) => (d.mealId === null ? [] : [d.mealId])),
      ...options.map((o) => o.mealId),
    ]);
    const meal = (id: number | null): MealSummary | null =>
      id === null ? null : (summaries.get(id) ?? null);

    return dates.map((date) => {
      const dinner = dinners.find((d) => d.date === date);
      const nightOptions = options.filter((o) => o.date === date);
      return {
        date,
        dinner: dinner
          ? {
              date,
              meal: meal(dinner.mealId),
              note: dinner.note,
              // A night timed only in minutes takes its speeds from them.
              prepSpeed:
                PrepSpeedSchema.nullable().catch(null).parse(dinner.prepSpeed) ??
                (dinner.prepMinutes === null ? null : speedOf('prep', dinner.prepMinutes)),
              cookSpeed:
                CookSpeedSchema.nullable().catch(null).parse(dinner.cookSpeed) ??
                (dinner.cookMinutes === null ? null : speedOf('cook', dinner.cookMinutes)),
              prepMinutes: dinner.prepMinutes,
              cookMinutes: dinner.cookMinutes,
            }
          : null,
        options: nightOptions
          .flatMap((o): DinnerOption[] => {
            const optionMeal = meal(o.mealId);
            if (!optionMeal) return [];
            return [
              {
                id: o.id,
                date,
                meal: optionMeal,
                proposedByUserId: o.proposedByUserId,
                votes: o.votes.map((v) => ({ userId: v.userId, value: toVoteValue(v.value) })),
                chosen: dinner?.mealId === o.mealId,
              },
            ];
          })
          // A stable sort, so equally liked options keep the order they were proposed in.
          .sort(byPreference),
      };
    });
  }

  async function night(household: HouseholdContext, date: string): Promise<Night> {
    const [result] = await nights(household, [date]);
    if (!result) throw notFound(`Night ${date} not found`);
    return result;
  }

  async function week(household: HouseholdContext, userId: string, date?: string): Promise<Week> {
    const dates = weekDates(date ?? household.today, household.weekStartsOn);
    const [weekNights, { members }] = await Promise.all([
      nights(household, dates),
      households.get(userId),
    ]);
    return {
      start: dates[0] ?? household.today,
      end: dates.at(-1) ?? household.today,
      today: household.today,
      nights: weekNights,
      members,
    };
  }

  /** Meal IDs already planned or proposed in a week, so suggestions skip them. */
  function mealsIn(planned: Week): Set<number> {
    return new Set(
      planned.nights.flatMap((n) => [
        ...(n.dinner?.meal ? [n.dinner.meal.id] : []),
        ...n.options.map((o) => o.meal.id),
      ]),
    );
  }

  async function requireMeals(userId: string, mealIds: readonly number[]): Promise<void> {
    const household = await households.context(userId);
    const found = await meals.summaries(household.id, mealIds);
    const missing = mealIds.filter((id) => !found.has(id));
    if (missing.length > 0) throw notFound(`Meal ${missing.join(', ')} not found`);
  }

  async function option(householdId: number, id: number) {
    const row = await Options.where({ id, householdId }).first();
    if (!row) throw notFound(`Option ${id} not found`);
    return row;
  }

  async function setDinner(userId: string, date: string, input: SetDinner): Promise<Night> {
    const household = await households.context(userId);
    if (input.mealId != null) await requireMeals(userId, [input.mealId]);
    const values = {
      mealId: input.mealId ?? null,
      note: input.note ?? null,
      updatedByUserId: userId,
    };
    const existing = await Dinners.where({ householdId: household.id, date }).first();
    if (existing) {
      // Logged times belong to the meal they were logged for.
      const mealChanged = existing.mealId !== values.mealId;
      await Dinners.where({ id: existing.id }).update(
        mealChanged
          ? { ...values, prepSpeed: null, cookSpeed: null, prepMinutes: null, cookMinutes: null }
          : values,
      );
    } else {
      await Dinners.create({ householdId: household.id, date, ...values });
    }
    Sentry.metrics.count('plan.dinner_set', 1);
    return night(household, date);
  }

  return {
    async week(userId: string, date?: string): Promise<Week> {
      return week(await households.context(userId), userId, date);
    },

    async night(userId: string, date: string): Promise<Night> {
      return night(await households.context(userId), date);
    },

    setDinner,

    /**
     * Records how long the night's meal took: prep, cooking or both (a field left out keeps
     * its time; null removes it). Only for a night that has come and has a meal: the times
     * are averaged per meal.
     */
    async logTimes(userId: string, date: string, times: LogDinnerTimes): Promise<Night> {
      if (Object.values(times).every((value) => value === undefined)) {
        throw new HttpError(400, 'no_times', 'Give a prep or cooking time');
      }
      const household = await households.context(userId);
      if (date > household.today) {
        throw new HttpError(400, 'not_yet', 'Log the time once you’ve cooked it');
      }
      const dinner = await Dinners.where({ householdId: household.id, date }).first();
      if (!dinner || dinner.mealId === null) {
        throw new HttpError(400, 'no_meal', 'Plan a meal for this night first');
      }
      const prep = partChange(
        'prep',
        { speed: dinner.prepSpeed, minutes: dinner.prepMinutes },
        times.prepSpeed,
        times.prepMinutes,
      );
      const cook = partChange(
        'cook',
        { speed: dinner.cookSpeed, minutes: dinner.cookMinutes },
        times.cookSpeed,
        times.cookMinutes,
      );
      await Dinners.where({ id: dinner.id }).update({
        ...(prep && { prepSpeed: prep.speed, prepMinutes: prep.minutes }),
        ...(cook && { cookSpeed: cook.speed, cookMinutes: cook.minutes }),
        updatedByUserId: userId,
      });
      Sentry.metrics.count('plan.times_logged', 1);
      return night(household, date);
    },

    /**
     * Trades two nights' plans: each night's dinner (meal, note and logged times) and its
     * options with their votes move to the other night. An empty night simply receives the
     * other's plan. One transaction, so nothing is half-swapped if it fails.
     */
    async swapNights(userId: string, date: string, other: string): Promise<Night[]> {
      if (date === other) {
        throw new HttpError(400, 'same_night', 'Choose a different night to swap with');
      }
      const household = await households.context(userId);
      await db.transaction(async (tx) => {
        const { Dinner, DinnerOption } = tx.orm.public;
        // One dinner per night and one option per meal per night: park the first night's
        // rows on a date no plan uses while the second night's move over.
        const parked = PARKING_DATE;
        for (const [from, to] of [
          [date, parked],
          [other, date],
          [parked, other],
        ] as const) {
          await Dinner.where({ householdId: household.id, date: from })
            .select('id')
            .updateAll({ date: to });
          await DinnerOption.where({ householdId: household.id, date: from })
            .select('id')
            .updateAll({ date: to });
        }
      });
      Sentry.metrics.count('plan.nights_swapped', 1);
      return [await night(household, date), await night(household, other)];
    },

    async clearDinner(userId: string, date: string): Promise<Night> {
      const household = await households.context(userId);
      await Dinners.where({ householdId: household.id, date }).deleteAll();
      return night(household, date);
    },

    /** Proposes meals for a night. Meals already proposed for it are left as they are. */
    async addOptions(userId: string, input: AddOptions): Promise<Night> {
      const household = await households.context(userId);
      await requireMeals(userId, input.mealIds);
      const existing = await Options.where({ householdId: household.id, date: input.date })
        .select('mealId')
        .limit(500)
        .all();
      const proposed = new Set(existing.map((o) => o.mealId));
      for (const mealId of new Set(input.mealIds)) {
        if (proposed.has(mealId)) continue;
        await Options.create({
          householdId: household.id,
          date: input.date,
          mealId,
          proposedByUserId: userId,
        });
      }
      return night(household, input.date);
    },

    async removeOption(userId: string, id: number): Promise<Night> {
      const household = await households.context(userId);
      const row = await option(household.id, id);
      await Options.where({ id: row.id }).delete();
      return night(household, row.date);
    },

    async vote(userId: string, optionId: number, { vote }: Vote): Promise<Night> {
      const household = await households.context(userId);
      const row = await option(household.id, optionId);
      const existing = await Votes.where({ optionId, userId }).first();
      if (vote === 'none') {
        if (existing) await Votes.where({ id: existing.id }).delete();
      } else if (existing) {
        await Votes.where({ id: existing.id }).update({ value: vote });
      } else {
        await Votes.create({ optionId, userId, value: vote });
      }
      return night(household, row.date);
    },

    /** Makes an option's meal the night's dinner (keeping any note). Options stay listed. */
    async chooseOption(userId: string, optionId: number): Promise<Night> {
      const household = await households.context(userId);
      const row = await option(household.id, optionId);
      const current = await Dinners.where({ householdId: household.id, date: row.date }).first();
      return setDinner(userId, row.date, { mealId: row.mealId, note: current?.note ?? null });
    },

    async suggest(userId: string, query: SuggestMealsQuery): Promise<Suggestion[]> {
      const household = await households.context(userId);
      const planned = await week(household, userId, query.date);
      const skip = mealsIn(planned);
      for (const id of query.exclude ?? []) skip.add(id);
      return meals.suggest(userId, query.count, skip, query.pace);
    },

    /**
     * Inspiration for a whole week: adds suggested options to every night that has neither a
     * dinner nor options, never repeating a meal already in the week.
     */
    async shuffleWeek(
      userId: string,
      date: string | undefined,
      optionsPerNight: number,
    ): Promise<ShuffleWeekResult> {
      const household = await households.context(userId);
      const before = await week(household, userId, date);
      const empty = before.nights.filter((n) => !n.dinner && n.options.length === 0);
      if (empty.length === 0) return { week: before, added: [] };

      const picks = await meals.suggest(userId, empty.length * optionsPerNight, mealsIn(before));
      if (picks.length === 0) {
        throw new HttpError(409, 'no_meals', 'Add some meals first, then shuffle');
      }
      for (const [i, n] of empty.entries()) {
        for (const pick of picks.slice(i * optionsPerNight, (i + 1) * optionsPerNight)) {
          await Options.create({
            householdId: household.id,
            date: n.date,
            mealId: pick.meal.id,
            proposedByUserId: userId,
          });
        }
      }
      const after = await week(household, userId, date);
      const emptyDates = new Set(empty.map((n) => n.date));
      return {
        week: after,
        added: after.nights.filter((n) => emptyDates.has(n.date)).flatMap((n) => n.options),
      };
    },
  };
}

export type PlanService = ReturnType<typeof createPlanService>;
