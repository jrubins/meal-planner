import { z } from 'zod';
import { CalendarDateSchema } from './dates.ts';
import { HouseholdMemberSchema } from './household.ts';
import { MealSummarySchema, MinutesSchema } from './meals.ts';
import { CookSpeedSchema, PrepSpeedSchema } from './speeds.ts';

// The weekly plan: one chosen dinner per night, plus options proposed for a night that each
// member votes on with a thumbs up or down.

/** How a member feels about an option: 😋 yay, 🤔 thinking about it, or 📅 a later date. */
export const VoteValueSchema = z.enum(['yay', 'maybe', 'later']);
export type VoteValue = z.infer<typeof VoteValueSchema>;

export const OptionVoteSchema = z.object({
  userId: z.string(),
  value: VoteValueSchema,
});
export type OptionVote = z.infer<typeof OptionVoteSchema>;

export const DinnerOptionSchema = z.object({
  id: z.number().int(),
  date: CalendarDateSchema,
  meal: MealSummarySchema,
  proposedByUserId: z.string(),
  votes: OptionVoteSchema.array(),
  /** True when this option's meal is the night's chosen dinner. */
  chosen: z.boolean(),
});
export type DinnerOption = z.infer<typeof DinnerOptionSchema>;

export const DinnerSchema = z.object({
  date: CalendarDateSchema,
  meal: MealSummarySchema.nullable(),
  note: z.string().nullable(),
  /** How long prep and cooking took: a speed each, and exact minutes if known (null: not logged). */
  prepSpeed: PrepSpeedSchema.nullable(),
  cookSpeed: CookSpeedSchema.nullable(),
  prepMinutes: z.number().int().nullable(),
  cookMinutes: z.number().int().nullable(),
});
export type Dinner = z.infer<typeof DinnerSchema>;

export const NightSchema = z.object({
  date: CalendarDateSchema,
  /** The chosen dinner, or null when nothing is planned. */
  dinner: DinnerSchema.nullable(),
  /** Most wanted first: fewest "later", then most "yay", then in the order proposed. */
  options: DinnerOptionSchema.array(),
});
export type Night = z.infer<typeof NightSchema>;

export const WeekSchema = z.object({
  start: CalendarDateSchema,
  end: CalendarDateSchema,
  today: CalendarDateSchema,
  nights: NightSchema.array(),
  members: HouseholdMemberSchema.array(),
});
export type Week = z.infer<typeof WeekSchema>;

export const DateParamsSchema = z.object({
  date: CalendarDateSchema.describe('A night, as YYYY-MM-DD'),
});

export const OptionIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const note = z
  .string()
  .trim()
  .max(200)
  .transform((value) => (value === '' ? null : value))
  .nullable();

export const SetDinnerSchema = z
  .object({
    mealId: z.number().int().positive().nullable().optional(),
    note: note.optional().describe('Free text, e.g. "eating out" or "leftovers"'),
  })
  .refine((value) => value.mealId != null || value.note != null, {
    message: 'Choose a meal or write a note',
  });
export type SetDinner = z.infer<typeof SetDinnerSchema>;

/**
 * PUT /plan/nights/:date/times: how long the night's meal took. For prep and for cooking,
 * give a speed, exact minutes (which set the speed), or both; a field left out keeps its
 * value, and null removes it (a null speed removes that part's minutes too). A new speed
 * without minutes clears minutes that no longer match it.
 */
export const LogDinnerTimesSchema = z
  .object({
    prepSpeed: PrepSpeedSchema.nullable()
      .optional()
      .describe('Prep (chopping, marinating, getting ready): "none", "quick", "medium" or "long"'),
    cookSpeed: CookSpeedSchema.nullable()
      .optional()
      .describe('Cooking (on the stove or in the oven): "quick", "medium" or "long"'),
    prepMinutes: MinutesSchema.nullable().optional().describe('Exact prep minutes, if known'),
    cookMinutes: MinutesSchema.nullable().optional().describe('Exact cooking minutes, if known'),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Give a prep or cooking time',
  });
export type LogDinnerTimes = z.infer<typeof LogDinnerTimesSchema>;

export const AddOptionsSchema = z.object({
  date: CalendarDateSchema,
  mealIds: z.number().int().positive().array().min(1).max(10),
});
export type AddOptions = z.infer<typeof AddOptionsSchema>;

/** POST /plan/nights/:date/swap: the other night to trade plans with. */
export const SwapNightsSchema = z.object({
  with: CalendarDateSchema.describe('The other night, as YYYY-MM-DD'),
});
export type SwapNights = z.infer<typeof SwapNightsSchema>;

/** Both nights after a swap: the one asked about first. */
export const SwapNightsResultSchema = z.object({ nights: NightSchema.array() });
export type SwapNightsResult = z.infer<typeof SwapNightsResultSchema>;

export const VoteSchema = z.object({
  vote: z
    .enum(['yay', 'maybe', 'later', 'none'])
    .describe(
      '"yay" (😋 want it), "maybe" (🤔 thinking about it), "later" (📅 not this time: save it for a later date); "none" removes your vote',
    ),
});
export type Vote = z.infer<typeof VoteSchema>;

export const ShuffleWeekSchema = z.object({
  optionsPerNight: z
    .number()
    .int()
    .min(1)
    .max(5)
    .default(2)
    .describe('How many suggested options to add to each night'),
});
export type ShuffleWeek = z.infer<typeof ShuffleWeekSchema>;

export const ShuffleWeekResultSchema = z.object({
  week: WeekSchema,
  /** Options added, for nights that had no dinner and no options. */
  added: DinnerOptionSchema.array(),
});
export type ShuffleWeekResult = z.infer<typeof ShuffleWeekResultSchema>;
