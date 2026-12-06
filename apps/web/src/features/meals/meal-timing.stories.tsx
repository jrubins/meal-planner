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

/** Prep and cooking both timed. */
export const PrepAndCooking: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/^Usually/)).toHaveTextContent(
      'Usually medium prep and medium cooking',
    );
    await expect(canvas.getByText(/^About/)).toHaveTextContent(
      'About 50 min in all · timed 3 times',
    );
  },
};

/** Only cooking timed so far. */
export const CookingOnly: Story = {
  args: { timing: TACOS.timing, timesEaten: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/^Usually/)).toHaveTextContent('Usually quick cooking');
  },
};

/** Made, but never timed: a hint to log the times. */
export const NotTimed: Story = { args: { timing: null, timesEaten: 2 } };
