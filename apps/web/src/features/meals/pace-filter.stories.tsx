import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import type { Pace } from '@app/shared';
import { PaceFilter } from './pace-filter';

/** The filter is controlled; this keeps its value, and reports each change. */
function Stateful({ onChange }: { onChange: (value: Pace | null) => void }) {
  const [value, setValue] = useState<Pace | null>(null);
  return (
    <PaceFilter
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const meta = {
  title: 'Meals/PaceFilter',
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
    await userEvent.click(canvas.getByRole('button', { name: 'Quick meals' }));
    await expect(args.onChange).toHaveBeenLastCalledWith('quick');
    await userEvent.click(canvas.getByRole('button', { name: 'Not too long' }));
    await expect(args.onChange).toHaveBeenLastCalledWith('not_long');
  },
};
