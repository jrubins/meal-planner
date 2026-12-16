import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EMPTY_NIGHT, PLANNED_NIGHT, TODAY, VOTING_NIGHT } from '@/test/sample-data';
import { MoveNightDialog } from './move-night-dialog';

const meta = {
  title: 'Plan/MoveNightDialog',
  component: MoveNightDialog,
  args: {
    open: true,
    onOpenChange: fn(),
    night: PLANNED_NIGHT,
    nights: [PLANNED_NIGHT, VOTING_NIGHT, EMPTY_NIGHT],
    today: TODAY,
    onMove: fn(async () => {}),
  },
} satisfies Meta<typeof MoveNightDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tuesday's dinner can swap with Wednesday (which has options) or move to empty Saturday. */
export const Default: Story = {
  play: async ({ args }) => {
    // The dialog renders outside the story's root.
    const dialog = within(await within(document.body).findByRole('dialog'));
    await expect(
      dialog.getByRole('button', { name: /^Wednesday.*3 options to vote on.*Swap$/ }),
    ).toBeVisible();
    // The night being moved isn't offered.
    await expect(dialog.queryByRole('button', { name: /Tuesday/ })).not.toBeInTheDocument();
    await userEvent.click(
      dialog.getByRole('button', { name: /^Saturday.*Nothing planned.*Move here$/ }),
    );
    await expect(args.onMove).toHaveBeenCalledWith(EMPTY_NIGHT.date);
  },
};
