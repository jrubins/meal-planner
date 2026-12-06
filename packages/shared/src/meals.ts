import { z } from 'zod';
import { CalendarDateSchema } from './dates.ts';
import { RecipeInputSchema, RecipeSchema } from './recipes.ts';
import { CookSpeedSchema, MealSpeedSchema, PaceSchema, PrepSpeedSchema } from './speeds.ts';

/** Image types photos may be uploaded as (the web app converts to JPEG before upload). */
export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PhotoContentTypeSchema = z.enum(PHOTO_CONTENT_TYPES);
export type PhotoContentType = z.infer<typeof PhotoContentTypeSchema>;
/** Largest photo upload, in bytes. Under Vercel Functions' 4.5 MB request limit. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

/** "meal": a photo of the dish. "recipe": a photo of the recipe, which Claude reads into text. */
export const PhotoKindSchema = z.enum(['meal', 'recipe']);
export type PhotoKind = z.infer<typeof PhotoKindSchema>;

/**
 * Reading a recipe photo into text, which runs in the background after upload:
 * "reading" until it finishes; "done" (text added to the meal's recipe), "not_a_recipe",
 * "failed" (can be retried) or "unavailable" (recipe reading isn't set up on this server).
 */
export const RecipeReadStatusSchema = z.enum([
  'reading',
  'done',
  'not_a_recipe',
  'failed',
  'unavailable',
]);
export type RecipeReadStatus = z.infer<typeof RecipeReadStatusSchema>;

export const MealPhotoSchema = z.object({
  id: z.number().int(),
  kind: PhotoKindSchema,
  /** Recipe photos only; null for meal photos. */
  readStatus: RecipeReadStatusSchema.nullable(),
  /** True when an AI image model made it from the meal's details (meal photos only). */
  generated: z.boolean(),
  /** API path that serves the image, e.g. /meals/3/photos/7. */
  path: z.string(),
  createdAt: z.iso.datetime(),
});
export type MealPhoto = z.infer<typeof MealPhotoSchema>;

/** One part (prep or cooking) of a meal across the nights it was timed. */
const partTiming = <T extends z.ZodType>(speed: T) =>
  z.object({
    /** The speed its average falls into. */
    speed,
    /** Average minutes: exact times where given, else each speed's typical minutes. */
    averageMinutes: z.number().int(),
    timesLogged: z.number().int(),
  });

/**
 * How long a meal takes, from the nights it was timed: prep and cooking (each a speed and
 * an average), their usual total, and the meal's overall speed. Null until it's timed.
 */
export const MealTimingSchema = z.object({
  prep: partTiming(PrepSpeedSchema).nullable(),
  cooking: partTiming(CookSpeedSchema).nullable(),
  /** Average prep plus average cooking (whichever are logged). */
  totalMinutes: z.number().int(),
  /** Long if either part usually is, quick if every part is, medium otherwise. */
  speed: MealSpeedSchema,
});
export type MealTiming = z.infer<typeof MealTimingSchema>;

/** Minutes of prep or cooking for one dinner: from 0 (none) to 10 hours. */
export const MinutesSchema = z
  .number()
  .int('Whole minutes')
  .min(0, 'Can’t be negative')
  .max(600, 'At most 10 hours');

/** Only meals of this pace (meals never timed are left out). */
const pace = PaceSchema.optional().describe(
  'Only quick meals ("quick") or meals that aren\'t long ("not_long"), by how long they usually take; meals never timed are left out',
);

/** A meal as plans show it: enough to render a card. */
export const MealSummarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  tags: z.string().array(),
  /**
   * API path of the cover: the first real photo of the dish, else the first generated one
   * (recipe photos are never the cover). Null when there are no photos of the dish.
   */
  coverPhotoPath: z.string().nullable(),
});
export type MealSummary = z.infer<typeof MealSummarySchema>;

export const MealSchema = MealSummarySchema.extend({
  description: z.string().nullable(),
  recipeUrl: z.string().nullable(),
  /** The recipe: read from recipe photos, or typed in. Null when there is none. */
  recipe: RecipeSchema.nullable(),
  /**
   * Photos of the dish and of the recipe: real photos before generated ones, then oldest
   * first, so the first photo of the dish is always its cover.
   */
  photos: MealPhotoSchema.array(),
  /** The most recent night (up to today) this meal was the dinner, or null. */
  lastEatenOn: CalendarDateSchema.nullable(),
  /** Nights (up to today) this meal was the dinner. */
  timesEaten: z.number().int(),
  /** How long it usually takes (prep, cooking, total), from logged times; null until logged. */
  timing: MealTimingSchema.nullable(),
  createdAt: z.iso.datetime(),
});
export type Meal = z.infer<typeof MealSchema>;

const tags = z
  .array(z.string().trim().toLowerCase().min(1).max(30))
  .max(10)
  .transform((list) => [...new Set(list)])
  .describe('Short lowercase labels, e.g. "quick", "vegetarian", "pasta"');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable();

const recipeUrl = z
  .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a web address' })])
  .transform((value) => (value === '' ? null : value))
  .nullable();

export const CreateMealSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  description: optionalText(2000).optional().describe('Notes: ingredients, how to make it, sides'),
  recipeUrl: recipeUrl.optional().describe('Link to the recipe'),
  recipe: RecipeInputSchema.nullable()
    .optional()
    .describe('The full recipe: ingredients and steps. Null removes it'),
  tags: tags.optional(),
});
export type CreateMeal = z.infer<typeof CreateMealSchema>;
export type CreateMealInput = z.input<typeof CreateMealSchema>;

export const UpdateMealSchema = CreateMealSchema.partial();
export type UpdateMeal = z.infer<typeof UpdateMealSchema>;

export const MealIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const MealPhotoParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
  photoId: z.coerce.number().int().positive(),
});

/** POST /meals/:id/photos?kind=recipe: which kind of photo the upload is (default "meal"). */
export const UploadPhotoQuerySchema = z.object({
  kind: PhotoKindSchema.default('meal'),
});

export const ListMealsQuerySchema = z.object({
  q: z.string().trim().max(100).optional().describe('Matches meal names, descriptions and tags'),
  tag: z.string().trim().toLowerCase().max(30).optional().describe('Only meals with this tag'),
  pace,
});
export type ListMealsQuery = z.infer<typeof ListMealsQuerySchema>;

export const SuggestionSchema = z.object({
  meal: MealSummarySchema,
  lastEatenOn: CalendarDateSchema.nullable(),
  timesEaten: z.number().int(),
  /** How quick the meal usually is, or null when it's never been timed. */
  speed: MealSpeedSchema.nullable(),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export const SuggestMealsQuerySchema = z.object({
  count: z.coerce.number().int().min(1).max(20).default(3).describe('How many meals to suggest'),
  date: CalendarDateSchema.optional().describe(
    'Skip meals already planned (or proposed) in the week containing this date. Default: today',
  ),
  exclude: z
    .union([z.coerce.number().int().positive(), z.coerce.number().int().positive().array()])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional()
    .describe('Meal IDs not to suggest (e.g. ones just rejected)'),
  pace,
});
export type SuggestMealsQuery = z.infer<typeof SuggestMealsQuerySchema>;
