import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { TimeFilter } from './time-filter';

/** The filter is controlled; this keeps its value, and reports each change. */
function Stateful({ onChange }: { onChange: (value: number | null) => void }) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <TimeFilter
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Meals/TimeFilter',
  component: Stateful,
  args: { onChange: fn() },
} satisfies Meta<typeof Stateful>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Any time' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Up to 30 min' }));
    await expect(args.onChange).toHaveBeenLastCalledWith(30);
    await userEvent.click(canvas.getByRole('button', { name: 'Up to 1 hr' }));
    await expect(args.onChange).toHaveBeenLastCalledWith(60);
  },
};
