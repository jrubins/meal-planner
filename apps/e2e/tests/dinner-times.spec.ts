import { addDays, HouseholdSchema } from '@app/shared';
import { createMeal } from './helpers.ts';
import { expect, test, unique } from './fixtures.ts';

/** "Tuesday" for a calendar date, as the week labels its nights. */
const weekday = (date: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

test.describe('dinner times', () => {
  test('logs tonight’s prep and cooking, and finds the meal by its usual time', async ({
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
      (
        await api.put(`/plan/nights/${yesterday}/times`, {
          data: { prepMinutes: 30, cookMinutes: 60 },
        })
      ).ok(),
    ).toBe(true);

    await page.goto('/');
    const night = page.getByRole('region', { name: weekday(today) });
    await night.getByRole('button', { name: /How long did it take\?/ }).click();
    const dialog = page.getByRole('dialog', { name: 'How long did it take?' });
    await dialog.getByRole('button', { name: 'Prep: 10 min' }).click();
    await dialog.getByLabel('Cooking minutes').fill('18');
    await capture('dinner-times-dialog');
    await dialog.getByRole('button', { name: 'Save times' }).click();
    await expect(dialog).toBeHidden();
    await expect(night.getByRole('button', { name: /Prep 10 min · Cook 18 min/ })).toBeVisible();
    await capture('week-dinner-times');

    // The meal's page shows its usual total, prep and cooking.
    await night.getByRole('link', { name: meal.name }).click();
    await expect(page.getByText(/Usually about\s*28 min\s*in all/)).toBeVisible();
    await expect(page.getByText(/^Prep ~10 min/)).toBeVisible();
    await expect(page.getByText(/^Cooking ~18 min/)).toBeVisible();
    await capture('meal-timing');

    // Short on time: "Up to 30 min" (prep and cooking together) keeps the stir fry, not the roast.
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
