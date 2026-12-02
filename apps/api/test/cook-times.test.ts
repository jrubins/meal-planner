import {
  addDays,
  ApiErrorSchema,
  HouseholdSchema,
  MealSchema,
  NightSchema,
  SuggestionSchema,
  type Meal,
  type Night,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, unique, uniqueUserId } from './helpers.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

/** A new user, and today's date in their (new) household. */
async function asNewUser() {
  const auth = await bearer(uniqueUserId());
  const res = await request(app).get('/household').set('Authorization', auth).expect(200);
  return { auth, today: HouseholdSchema.parse(res.body).today };
}

async function createMeal(auth: string, name = unique('Meal')): Promise<Meal> {
  const res = await request(app).post('/meals').set('Authorization', auth).send({ name });
  expect(res.status).toBe(201);
  return MealSchema.parse(res.body);
}

async function plan(auth: string, date: string, body: object): Promise<Night> {
  const res = await request(app)
    .put(`/plan/nights/${date}/dinner`)
    .set('Authorization', auth)
    .send(body)
    .expect(200);
  return NightSchema.parse(res.body);
}

const logTime = (auth: string, date: string, minutes: number | null) =>
  request(app).put(`/plan/nights/${date}/cook-time`).set('Authorization', auth).send({ minutes });

async function getMeal(auth: string, id: number): Promise<Meal> {
  const res = await request(app).get(`/meals/${id}`).set('Authorization', auth).expect(200);
  return MealSchema.parse(res.body);
}

describe('cook times', () => {
  it('logs how long a night took and averages a meal’s times', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    expect(meal.cookTime).toBeNull();

    for (const [daysAgo, minutes] of [
      [0, 40],
      [3, 55],
      [9, 30],
    ] as const) {
      const date = addDays(today, -daysAgo);
      await plan(auth, date, { mealId: meal.id });
      const res = await logTime(auth, date, minutes).expect(200);
      expect(NightSchema.parse(res.body).dinner?.cookMinutes).toBe(minutes);
    }

    expect((await getMeal(auth, meal.id)).cookTime).toEqual({
      averageMinutes: 42,
      fewestMinutes: 30,
      mostMinutes: 55,
      timesLogged: 3,
    });

    // Removing one time leaves the others.
    await logTime(auth, today, null).expect(200);
    expect((await getMeal(auth, meal.id)).cookTime).toMatchObject({
      averageMinutes: 43,
      timesLogged: 2,
    });
  });

  it('clears the time when the night’s meal changes, and keeps it otherwise', async () => {
    const { auth, today } = await asNewUser();
    const [first, second] = [await createMeal(auth), await createMeal(auth)];
    await plan(auth, today, { mealId: first.id });
    await logTime(auth, today, 25).expect(200);

    // Same meal, new note: the time stays.
    const kept = await plan(auth, today, { mealId: first.id, note: 'Doubled it' });
    expect(kept.dinner?.cookMinutes).toBe(25);

    const changed = await plan(auth, today, { mealId: second.id });
    expect(changed.dinner?.cookMinutes).toBeNull();
    expect((await getMeal(auth, first.id)).cookTime).toBeNull();
  });

  it('only logs a time for a night that has come and has a meal', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    const tomorrow = addDays(today, 1);
    await plan(auth, tomorrow, { mealId: meal.id });
    const future = await logTime(auth, tomorrow, 30).expect(400);
    expect(ApiErrorSchema.parse(future.body).error.code).toBe('not_yet');

    await plan(auth, today, { note: 'Eating out' });
    const noteOnly = await logTime(auth, today, 30).expect(400);
    expect(ApiErrorSchema.parse(noteOnly.body).error.code).toBe('no_meal');

    const empty = await logTime(auth, addDays(today, -1), 30).expect(400);
    expect(ApiErrorSchema.parse(empty.body).error.code).toBe('no_meal');
  });

  it('rejects times that aren’t whole minutes from 1 to 600', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    await plan(auth, today, { mealId: meal.id });
    for (const minutes of [0, 601, 12.5]) {
      await logTime(auth, today, minutes).expect(400);
    }
  });

  it('never touches another household’s night', async () => {
    const owner = await asNewUser();
    const meal = await createMeal(owner.auth);
    await plan(owner.auth, owner.today, { mealId: meal.id });
    await logTime(owner.auth, owner.today, 30).expect(200);

    const other = await asNewUser();
    await logTime(other.auth, owner.today, 90).expect(400);
    expect((await getMeal(owner.auth, meal.id)).cookTime?.averageMinutes).toBe(30);
  });

  it('finds quick meals by their usual time', async () => {
    const { auth, today } = await asNewUser();
    const quick = await createMeal(auth, unique('Quick'));
    const slow = await createMeal(auth, unique('Slow'));
    const untimed = await createMeal(auth, unique('Untimed'));
    await plan(auth, today, { mealId: quick.id });
    await logTime(auth, today, 20).expect(200);
    await plan(auth, addDays(today, -1), { mealId: slow.id });
    await logTime(auth, addDays(today, -1), 90).expect(200);

    const listed = await request(app)
      .get('/meals?maxMinutes=30')
      .set('Authorization', auth)
      .expect(200);
    const ids = MealSchema.array()
      .parse(listed.body)
      .map((meal) => meal.id);
    expect(ids).toContain(quick.id);
    expect(ids).not.toContain(slow.id);
    expect(ids).not.toContain(untimed.id);

    // Suggestions for next week (this week's nights are planned), quick meals only.
    const suggested = await request(app)
      .get(`/meals/suggestions?count=5&maxMinutes=30&date=${addDays(today, 7)}`)
      .set('Authorization', auth)
      .expect(200);
    const suggestions = SuggestionSchema.array().parse(suggested.body);
    expect(suggestions.map((s) => [s.meal.id, s.averageCookMinutes])).toEqual([[quick.id, 20]]);
  });
});
