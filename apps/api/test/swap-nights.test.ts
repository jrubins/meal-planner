import {
  ApiErrorSchema,
  MealSchema,
  NightSchema,
  SwapNightsResultSchema,
  type Meal,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, unique, uniqueUserId } from './helpers.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

async function createMeal(auth: string): Promise<Meal> {
  const res = await request(app)
    .post('/meals')
    .set('Authorization', auth)
    .send({ name: unique('Meal') })
    .expect(201);
  return MealSchema.parse(res.body);
}

const plan = (auth: string, date: string, body: object) =>
  request(app).put(`/plan/nights/${date}/dinner`).set('Authorization', auth).send(body).expect(200);

async function propose(auth: string, date: string, mealIds: number[]) {
  const res = await request(app)
    .post('/plan/options')
    .set('Authorization', auth)
    .send({ date, mealIds })
    .expect(201);
  return NightSchema.parse(res.body);
}

const swap = (auth: string, date: string, other: string) =>
  request(app).post(`/plan/nights/${date}/swap`).set('Authorization', auth).send({ with: other });

async function getNight(auth: string, date: string) {
  const res = await request(app).get(`/plan/nights/${date}`).set('Authorization', auth).expect(200);
  return NightSchema.parse(res.body);
}

describe('swapping nights', () => {
  it('trades two nights’ dinners and options, with notes, times and votes', async () => {
    const userId = uniqueUserId();
    const auth = await bearer(userId);
    const [tacos, curry, pasta, soup] = [
      await createMeal(auth),
      await createMeal(auth),
      await createMeal(auth),
      await createMeal(auth),
    ];
    await plan(auth, '2026-10-06', { mealId: tacos.id, note: 'Extra salsa' });
    await request(app)
      .put('/plan/nights/2026-10-06/times')
      .set('Authorization', auth)
      .send({ prepSpeed: 'quick' })
      .expect(200);
    const options = await propose(auth, '2026-10-06', [pasta.id]);
    const optionId = options.options[0]?.id;
    if (!optionId) throw new Error('expected an option');
    // A vote on the option (whatever the vote names are) moves with it.
    await db.orm.public.OptionVote.create({ optionId, userId, value: 'up' });
    await plan(auth, '2026-10-08', { mealId: curry.id });
    await propose(auth, '2026-10-08', [soup.id]);

    const res = await swap(auth, '2026-10-06', '2026-10-08').expect(200);
    const [tuesday, thursday] = SwapNightsResultSchema.parse(res.body).nights;
    expect(tuesday).toMatchObject({
      date: '2026-10-06',
      dinner: { meal: { id: curry.id }, note: null },
      options: [{ meal: { id: soup.id } }],
    });
    expect(thursday).toMatchObject({
      date: '2026-10-08',
      dinner: { meal: { id: tacos.id }, note: 'Extra salsa', prepSpeed: 'quick' },
      options: [{ id: optionId, meal: { id: pasta.id }, votes: [{ userId }] }],
    });
    // And it's what the nights now hold.
    expect((await getNight(auth, '2026-10-08')).dinner?.meal?.id).toBe(tacos.id);
  });

  it('moves a plan to an empty night', async () => {
    const auth = await bearer(uniqueUserId());
    const meal = await createMeal(auth);
    await plan(auth, '2026-10-13', { mealId: meal.id });

    const res = await swap(auth, '2026-10-13', '2026-10-15').expect(200);
    const [from, to] = SwapNightsResultSchema.parse(res.body).nights;
    expect(from).toMatchObject({ dinner: null, options: [] });
    expect(to?.dinner?.meal?.id).toBe(meal.id);
  });

  it('swaps when the same meal is an option on both nights', async () => {
    const auth = await bearer(uniqueUserId());
    const [shared, onlyFirst] = [await createMeal(auth), await createMeal(auth)];
    await propose(auth, '2026-10-20', [shared.id, onlyFirst.id]);
    await propose(auth, '2026-10-21', [shared.id]);

    const res = await swap(auth, '2026-10-20', '2026-10-21').expect(200);
    const [first, second] = SwapNightsResultSchema.parse(res.body).nights;
    expect(first?.options.map((o) => o.meal.id)).toEqual([shared.id]);
    expect(second?.options.map((o) => o.meal.id).sort()).toEqual([shared.id, onlyFirst.id].sort());
  });

  it('refuses to swap a night with itself', async () => {
    const auth = await bearer(uniqueUserId());
    const res = await swap(auth, '2026-10-27', '2026-10-27').expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('same_night');
  });

  it('only touches the signed-in household’s nights', async () => {
    const owner = await bearer(uniqueUserId());
    const ownerMeal = await createMeal(owner);
    await plan(owner, '2026-11-03', { mealId: ownerMeal.id });

    const other = await bearer(uniqueUserId());
    const otherMeal = await createMeal(other);
    await plan(other, '2026-11-05', { mealId: otherMeal.id });
    await swap(other, '2026-11-03', '2026-11-05').expect(200);

    expect((await getNight(owner, '2026-11-03')).dinner?.meal?.id).toBe(ownerMeal.id);
    expect((await getNight(owner, '2026-11-05')).dinner).toBeNull();
    expect((await getNight(other, '2026-11-03')).dinner?.meal?.id).toBe(otherMeal.id);
  });
});
