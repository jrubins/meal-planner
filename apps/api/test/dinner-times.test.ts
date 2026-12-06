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
  it('logs prep and cooking as speeds, and rates the meal from them', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    expect(meal.timing).toBeNull();

    for (const [daysAgo, prepSpeed, cookSpeed] of [
      [0, 'quick', 'medium'],
      [3, 'quick', 'medium'],
      [9, 'medium', 'medium'],
    ] as const) {
      const date = addDays(today, -daysAgo);
      await plan(auth, date, { mealId: meal.id });
      const res = await logTimes(auth, date, { prepSpeed, cookSpeed }).expect(200);
      expect(NightSchema.parse(res.body).dinner).toMatchObject({
        prepSpeed,
        cookSpeed,
        prepMinutes: null,
        cookMinutes: null,
      });
    }

    // Speeds stand in for their typical minutes: prep (5 + 5 + 15) / 3, cooking 30.
    expect((await getMeal(auth, meal.id)).timing).toEqual({
      prep: { speed: 'quick', averageMinutes: 8, timesLogged: 3 },
      cooking: { speed: 'medium', averageMinutes: 30, timesLogged: 3 },
      totalMinutes: 38,
      speed: 'medium',
    });
  });

  it('takes exact minutes when known, and sets the speed from them', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    await plan(auth, today, { mealId: meal.id });

    const res = await logTimes(auth, today, { prepMinutes: 0, cookMinutes: 50 }).expect(200);
    expect(NightSchema.parse(res.body).dinner).toMatchObject({
      prepSpeed: 'none',
      cookSpeed: 'long',
      prepMinutes: 0,
      cookMinutes: 50,
    });
    expect((await getMeal(auth, meal.id)).timing).toMatchObject({
      cooking: { speed: 'long', averageMinutes: 50 },
      speed: 'long',
    });

    // A new speed on its own drops minutes that no longer fit it...
    const quicker = await logTimes(auth, today, { cookSpeed: 'medium' }).expect(200);
    expect(NightSchema.parse(quicker.body).dinner).toMatchObject({
      cookSpeed: 'medium',
      cookMinutes: null,
      prepMinutes: 0,
    });
    // ...but keeps ones that do.
    await logTimes(auth, today, { cookMinutes: 40 }).expect(200);
    const same = await logTimes(auth, today, { cookSpeed: 'medium' }).expect(200);
    expect(NightSchema.parse(same.body).dinner).toMatchObject({ cookMinutes: 40 });

    // Removing the exact minutes keeps the speed; a null speed removes the part.
    const noMinutes = await logTimes(auth, today, { cookMinutes: null }).expect(200);
    expect(NightSchema.parse(noMinutes.body).dinner).toMatchObject({
      cookSpeed: 'medium',
      cookMinutes: null,
    });
    const removed = await logTimes(auth, today, { prepSpeed: null }).expect(200);
    expect(NightSchema.parse(removed.body).dinner).toMatchObject({
      prepSpeed: null,
      prepMinutes: null,
      cookSpeed: 'medium',
    });
  });

  it('reads nights timed in minutes before speeds existed', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    const night = await plan(auth, today, { mealId: meal.id });
    if (!night.dinner) throw new Error('expected a dinner');
    // As stored before this change: minutes only.
    await db.orm.public.Dinner.where({ date: today, mealId: meal.id })
      .select('id')
      .update({ prepMinutes: 12, cookMinutes: 15 });
    const res = await request(app)
      .get(`/plan/nights/${today}`)
      .set('Authorization', auth)
      .expect(200);
    expect(NightSchema.parse(res.body).dinner).toMatchObject({
      prepSpeed: 'medium',
      cookSpeed: 'quick',
    });
    expect((await getMeal(auth, meal.id)).timing).toMatchObject({
      prep: { speed: 'medium', averageMinutes: 12 },
      cooking: { speed: 'quick', averageMinutes: 15 },
      speed: 'medium',
    });
  });

  it('clears the times when the night’s meal changes, and keeps them otherwise', async () => {
    const { auth, today } = await asNewUser();
    const [first, second] = [await createMeal(auth), await createMeal(auth)];
    await plan(auth, today, { mealId: first.id });
    await logTimes(auth, today, { prepSpeed: 'quick', cookMinutes: 25 }).expect(200);

    // Same meal, new note: the times stay.
    const kept = await plan(auth, today, { mealId: first.id, note: 'Doubled it' });
    expect(kept.dinner).toMatchObject({ prepSpeed: 'quick', cookMinutes: 25 });

    const changed = await plan(auth, today, { mealId: second.id });
    expect(changed.dinner).toMatchObject({
      prepSpeed: null,
      cookSpeed: null,
      prepMinutes: null,
      cookMinutes: null,
    });
    expect((await getMeal(auth, first.id)).timing).toBeNull();
  });

  it('only logs times for a night that has come and has a meal', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    const tomorrow = addDays(today, 1);
    await plan(auth, tomorrow, { mealId: meal.id });
    const future = await logTimes(auth, tomorrow, { cookSpeed: 'quick' }).expect(400);
    expect(ApiErrorSchema.parse(future.body).error.code).toBe('not_yet');

    await plan(auth, today, { note: 'Eating out' });
    const noteOnly = await logTimes(auth, today, { cookSpeed: 'quick' }).expect(400);
    expect(ApiErrorSchema.parse(noteOnly.body).error.code).toBe('no_meal');

    const empty = await logTimes(auth, addDays(today, -1), { cookSpeed: 'quick' }).expect(400);
    expect(ApiErrorSchema.parse(empty.body).error.code).toBe('no_meal');
  });

  it('rejects unknown speeds, bad minutes, or nothing at all', async () => {
    const { auth, today } = await asNewUser();
    const meal = await createMeal(auth);
    await plan(auth, today, { mealId: meal.id });
    for (const body of [
      { cookSpeed: 'none' },
      { prepSpeed: 'slow' },
      { cookMinutes: -1 },
      { prepMinutes: 601 },
      { cookMinutes: 12.5 },
      {},
    ]) {
      await logTimes(auth, today, body).expect(400);
    }
  });

  it('never touches another household’s night', async () => {
    const owner = await asNewUser();
    const meal = await createMeal(owner.auth);
    await plan(owner.auth, owner.today, { mealId: meal.id });
    await logTimes(owner.auth, owner.today, { cookSpeed: 'quick' }).expect(200);

    const other = await asNewUser();
    await logTimes(other.auth, owner.today, { cookSpeed: 'long' }).expect(400);
    expect((await getMeal(owner.auth, meal.id)).timing?.speed).toBe('quick');
  });

  it('finds quick meals, and meals that aren’t long', async () => {
    const { auth, today } = await asNewUser();
    const quick = await createMeal(auth, unique('Quick'));
    const medium = await createMeal(auth, unique('Medium'));
    // Quick to cook, but a long marinade: a long meal.
    const marinated = await createMeal(auth, unique('Marinated'));
    const untimed = await createMeal(auth, unique('Untimed'));
    for (const [daysAgo, meal, times] of [
      [0, quick, { prepSpeed: 'none', cookSpeed: 'quick' }],
      [1, medium, { prepSpeed: 'quick', cookSpeed: 'medium' }],
      [2, marinated, { prepSpeed: 'long', cookSpeed: 'quick' }],
    ] as const) {
      await plan(auth, addDays(today, -daysAgo), { mealId: meal.id });
      await logTimes(auth, addDays(today, -daysAgo), times).expect(200);
    }

    const ids = async (pace: string) =>
      MealSchema.array()
        .parse((await request(app).get(`/meals?pace=${pace}`).set('Authorization', auth)).body)
        .map((meal) => meal.id);
    const quickIds = await ids('quick');
    expect(quickIds).toContain(quick.id);
    for (const id of [medium.id, marinated.id, untimed.id]) expect(quickIds).not.toContain(id);
    const notLongIds = await ids('not_long');
    expect(notLongIds).toEqual(expect.arrayContaining([quick.id, medium.id]));
    for (const id of [marinated.id, untimed.id]) expect(notLongIds).not.toContain(id);

    // Suggestions for next week (this week's nights are planned), quick meals only.
    const suggested = await request(app)
      .get(`/meals/suggestions?count=5&pace=quick&date=${addDays(today, 7)}`)
      .set('Authorization', auth)
      .expect(200);
    const suggestions = SuggestionSchema.array().parse(suggested.body);
    expect(suggestions.map((s) => [s.meal.id, s.speed])).toEqual([[quick.id, 'quick']]);
  });
});
