import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { TACOS, TIKKA } from '@/test/sample-data';
import { MealTimingSummary } from './meal-timing';

const meta = {
  title: 'Meals/MealTimingSummary',
  component: MealTimingSummary,
  args: { timing: TIKKA.timing, timesEaten: 3 },
} satisfies Meta<typeof MealTimingSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Prep and cooking both logged: the total, then each with its range. */
export const PrepAndCooking: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Usually about/)).toHaveTextContent(
      'Usually about 50 min in all',
    );
    await expect(canvas.getByText(/^Prep/)).toHaveTextContent(
      'Prep ~15 min (10 min – 20 min, logged 3 times)',
    );
    await expect(canvas.getByText(/^Cooking/)).toHaveTextContent('Cooking ~35 min');
  },
};

/** Only cooking logged so far. */
export const CookingOnly: Story = {
  args: { timing: TACOS.timing, timesEaten: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/^Prep/)).toHaveTextContent('Prep: not logged yet');
  },
};

/** Made, but never timed: a hint to log the times. */
export const NotTimed: Story = { args: { timing: null, timesEaten: 2 } };
