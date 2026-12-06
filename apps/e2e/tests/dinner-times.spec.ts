import { addDays, HouseholdSchema } from '@app/shared';
import { createMeal } from './helpers.ts';
import { expect, test, unique } from './fixtures.ts';

/** "Tuesday" for a calendar date, as the week labels its nights. */
const weekday = (date: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

test.describe('dinner times', () => {
  test('logs how quick tonight’s prep and cooking were, and finds quick meals', async ({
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
          data: { prepSpeed: 'long', cookSpeed: 'long' },
        })
      ).ok(),
    ).toBe(true);

    await page.goto('/');
    const night = page.getByRole('region', { name: weekday(today) });
    await night.getByRole('button', { name: /How long did it take\?/ }).click();
    const dialog = page.getByRole('dialog', { name: 'How long did it take?' });
    await dialog.getByRole('button', { name: 'Prep: Quick' }).click();
    await dialog.getByRole('button', { name: 'Cooking: Quick' }).click();
    await capture('dinner-times-dialog');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(night.getByRole('button', { name: /Quick prep · Quick cook/ })).toBeVisible();
    await capture('week-dinner-times');

    // The meal's page shows its usual total, prep and cooking.
    await night.getByRole('link', { name: meal.name }).click();
    await expect(page.getByText(/Usually\s*quick prep and quick cooking/)).toBeVisible();
    await expect(page.getByText(/About\s*20 min\s*in all · timed once/)).toBeVisible();
    await capture('meal-timing');

    // Short on time: "Quick meals" keeps the stir fry and hides the long roast.
    await page.goto('/meals');
    await expect(page.getByRole('link', { name: new RegExp(slow.name) })).toBeVisible();
    const quick = page.getByRole('button', { name: 'Quick meals' });
    await quick.click();
    await expect(quick).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: new RegExp(meal.name) })).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(slow.name) })).toBeHidden();
    await capture('meals-quick');
  });
});
