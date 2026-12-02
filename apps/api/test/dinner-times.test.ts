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

const logTimes = (auth: string, date: string, times: object) =>
  request(app).put(`/plan/nights/${date}/times`).set('Authorization', auth).send(times);

async function getMeal(auth: string, id: number): Promise<Meal> {
  const res = await request(app).get(`/meals/${id}`).set('Authorization', auth).expect(200);
  return MealSchema.parse(res.body);
}

describe('dinner times', () => {
  it('logs prep and cooking separately and averages each, with their total', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    expect(meal.timing).toBeNull();

    for (const [daysAgo, prepMinutes, cookMinutes] of [
      [0, 10, 40],
      [3, 20, 55],
      [9, 15, 30],
    ] as const) {
      const date = addDays(today, -daysAgo);
      await plan(auth, date, { mealId: meal.id });
      const res = await logTimes(auth, date, { prepMinutes, cookMinutes }).expect(200);
      expect(NightSchema.parse(res.body).dinner).toMatchObject({ prepMinutes, cookMinutes });
    }

    expect((await getMeal(auth, meal.id)).timing).toEqual({
      prep: { averageMinutes: 15, fewestMinutes: 10, mostMinutes: 20, timesLogged: 3 },
      cooking: { averageMinutes: 42, fewestMinutes: 30, mostMinutes: 55, timesLogged: 3 },
      totalMinutes: 57,
    });

    // Removing tonight's cooking time keeps its prep time and the other nights' times.
    await logTimes(auth, today, { cookMinutes: null }).expect(200);
    expect((await getMeal(auth, meal.id)).timing).toMatchObject({
      prep: { averageMinutes: 15, timesLogged: 3 },
      cooking: { averageMinutes: 43, timesLogged: 2 },
      totalMinutes: 58,
    });
  });

  it('logs one kind of time on its own, keeping the other', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    await plan(auth, today, { mealId: meal.id });

    await logTimes(auth, today, { cookMinutes: 25 }).expect(200);
    const res = await logTimes(auth, today, { prepMinutes: 0 }).expect(200);
    expect(NightSchema.parse(res.body).dinner).toMatchObject({ prepMinutes: 0, cookMinutes: 25 });
    expect((await getMeal(auth, meal.id)).timing).toMatchObject({
      prep: { averageMinutes: 0 },
      cooking: { averageMinutes: 25 },
      totalMinutes: 25,
    });

    // Only cooking logged on a meal: its total is the cooking time.
    const other = await createMeal(auth);
    await plan(auth, addDays(today, -1), { mealId: other.id });
    await logTimes(auth, addDays(today, -1), { cookMinutes: 35 }).expect(200);
    expect((await getMeal(auth, other.id)).timing).toEqual({
      prep: null,
      cooking: { averageMinutes: 35, fewestMinutes: 35, mostMinutes: 35, timesLogged: 1 },
      totalMinutes: 35,
    });
  });

  it('clears the times when the night’s meal changes, and keeps them otherwise', async () => {
    const { auth, today } = await asNewUser();
    const [first, second] = [await createMeal(auth), await createMeal(auth)];
    await plan(auth, today, { mealId: first.id });
    await logTimes(auth, today, { prepMinutes: 10, cookMinutes: 25 }).expect(200);

    // Same meal, new note: the times stay.
    const kept = await plan(auth, today, { mealId: first.id, note: 'Doubled it' });
    expect(kept.dinner).toMatchObject({ prepMinutes: 10, cookMinutes: 25 });

    const changed = await plan(auth, today, { mealId: second.id });
    expect(changed.dinner).toMatchObject({ prepMinutes: null, cookMinutes: null });
    expect((await getMeal(auth, first.id)).timing).toBeNull();
  });

  it('only logs times for a night that has come and has a meal', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    const tomorrow = addDays(today, 1);
    await plan(auth, tomorrow, { mealId: meal.id });
    const future = await logTimes(auth, tomorrow, { cookMinutes: 30 }).expect(400);
    expect(ApiErrorSchema.parse(future.body).error.code).toBe('not_yet');

    await plan(auth, today, { note: 'Eating out' });
    const noteOnly = await logTimes(auth, today, { cookMinutes: 30 }).expect(400);
    expect(ApiErrorSchema.parse(noteOnly.body).error.code).toBe('no_meal');

    const empty = await logTimes(auth, addDays(today, -1), { cookMinutes: 30 }).expect(400);
    expect(ApiErrorSchema.parse(empty.body).error.code).toBe('no_meal');
  });

  it('rejects times that aren’t whole minutes from 0 to 600, or no times at all', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    await plan(auth, today, { mealId: meal.id });
    for (const body of [{ cookMinutes: -1 }, { prepMinutes: 601 }, { cookMinutes: 12.5 }, {}]) {
      await logTimes(auth, today, body).expect(400);
    }
  });

  it('never touches another household’s night', async () => {
    const owner = await asNewUser();
    const meal = await createMeal(owner.auth);
    await plan(owner.auth, owner.today, { mealId: meal.id });
    await logTimes(owner.auth, owner.today, { cookMinutes: 30 }).expect(200);

    const other = await asNewUser();
    await logTimes(other.auth, owner.today, { cookMinutes: 90 }).expect(400);
    expect((await getMeal(owner.auth, meal.id)).timing?.totalMinutes).toBe(30);
  });

  it('finds quick meals by their usual total time', async () => {
    const { auth, today } = await asNewUser();
    const quick = await createMeal(auth, unique('Quick'));
    // Quick to cook, but with long prep: too slow for 30 minutes in total.
    const prepHeavy = await createMeal(auth, unique('Marinated'));
    const untimed = await createMeal(auth, unique('Untimed'));
    await plan(auth, today, { mealId: quick.id });
    await logTimes(auth, today, { prepMinutes: 5, cookMinutes: 20 }).expect(200);
    await plan(auth, addDays(today, -1), { mealId: prepHeavy.id });
    await logTimes(auth, addDays(today, -1), { prepMinutes: 40, cookMinutes: 10 }).expect(200);

    const listed = await request(app)
      .get('/meals?maxMinutes=30')
      .set('Authorization', auth)
      .expect(200);
    const ids = MealSchema.array()
      .parse(listed.body)
      .map((meal) => meal.id);
    expect(ids).toContain(quick.id);
    expect(ids).not.toContain(prepHeavy.id);
    expect(ids).not.toContain(untimed.id);

    // Suggestions for next week (this week's nights are planned), quick meals only.
    const suggested = await request(app)
      .get(`/meals/suggestions?count=5&maxMinutes=30&date=${addDays(today, 7)}`)
      .set('Authorization', auth)
      .expect(200);
    const suggestions = SuggestionSchema.array().parse(suggested.body);
    expect(suggestions.map((s) => [s.meal.id, s.usualMinutes])).toEqual([[quick.id, 25]]);
  });
});
