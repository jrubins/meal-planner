import { addDays, HouseholdSchema } from '@app/shared';
import { createMeal } from './helpers.ts';
import { expect, test, unique } from './fixtures.ts';

/** "Tuesday" for a calendar date, as the week labels its nights. */
const weekday = (date: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

test.describe('cook times', () => {
  test('logs how long tonight took, and finds the meal by its time', async ({
    page,
    api,
    capture,
  }) => {
    const { today } = HouseholdSchema.parse(await (await api.get('/household')).json());
    const meal = await createMeal(api, unique('Stir fry'));
    const planned = await api.put(`/plan/nights/${today}/dinner`, { data: { mealId: meal.id } });
    expect(planned.ok()).toBe(true);
    // A slower meal, cooked yesterday, to filter out later.
    const slow = await createMeal(api, unique('Roast'));
    const yesterday = addDays(today, -1);
    expect(
      (await api.put(`/plan/nights/${yesterday}/dinner`, { data: { mealId: slow.id } })).ok(),
    ).toBe(true);
    expect(
      (await api.put(`/plan/nights/${yesterday}/cook-time`, { data: { minutes: 90 } })).ok(),
    ).toBe(true);

    await page.goto('/');
    const night = page.getByRole('region', { name: weekday(today) });
    await night.getByRole('button', { name: /How long did it take\?/ }).click();
    const dialog = page.getByRole('dialog', { name: 'How long did it take?' });
    await dialog.getByRole('button', { name: '20 min' }).click();
    await capture('cook-time-dialog');
    await dialog.getByRole('button', { name: 'Save time' }).click();
    await expect(dialog).toBeHidden();
    await expect(night.getByRole('button', { name: /Took 20 min/ })).toBeVisible();
    await capture('week-cook-time');

    // The meal's page shows its usual time.
    await night.getByRole('link', { name: meal.name }).click();
    await expect(page.getByText(/Usually about\s*20 min/)).toBeVisible();

    // Short on time: "Up to 30 min" on the Meals page keeps the quick meal and hides the roast.
    await page.goto('/meals');
    await expect(page.getByRole('link', { name: new RegExp(slow.name) })).toBeVisible();
    const quick = page.getByRole('button', { name: 'Up to 30 min' });
    await quick.click();
    await expect(quick).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: new RegExp(meal.name) })).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(slow.name) })).toBeHidden();
    await capture('meals-quick');
  });
});
