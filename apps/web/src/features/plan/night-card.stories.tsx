import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import {
  CURRY,
  EMPTY_NIGHT,
  ME,
  MEMBERS,
  PLANNED_NIGHT,
  TODAY,
  VOTING_NIGHT,
} from '@/test/sample-data';
import { withRouter } from '@/test/story-router';
import { NightCard } from './night-card';

const meta = {
  title: 'Plan/NightCard',
  component: NightCard,
  args: {
    night: PLANNED_NIGHT,
    today: TODAY,
    me: ME,
    members: MEMBERS,
    onPlan: fn(),
    onAddOptions: fn(),
    onShuffle: fn(),
    onClearDinner: fn(),
    onVote: fn(),
    onChoose: fn(),
    onRemoveOption: fn(),
    onUseSuggestion: fn(),
    onProposeSuggestion: fn(),
    onDismissSuggestion: fn(),
    onLogTimes: fn(async () => {}),
  },
  decorators: [withRouter, (Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof NightCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tonight, with a meal and a note. The meal's name opens its page. */
export const Planned: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Chicken tikka masala' })).toHaveAttribute(
      'href',
      '/meals/1',
    );
  },
};

export const NothingPlanned: Story = {
  args: { night: EMPTY_NIGHT },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Nothing planned yet')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Plan Saturday’s dinner' }));
    await expect(args.onPlan).toHaveBeenCalled();
  },
};

/** Options proposed by Sam: I liked the tacos; Sam isn't keen on the risotto. */
export const Voting: Story = {
  args: { night: VOTING_NIGHT },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const yum = canvas.getByRole('button', { name: 'Yum for Fish tacos' });
    await expect(yum).toHaveAttribute('aria-pressed', 'true');
    // Pressing my face again takes the vote back.
    await userEvent.click(yum);
    await expect(args.onVote).toHaveBeenCalledWith(11, 'none');
    await userEvent.click(canvas.getByRole('button', { name: 'Yuck for Mushroom risotto' }));
    await expect(args.onVote).toHaveBeenCalledWith(12, 'yuck');
    await userEvent.click(canvas.getByRole('button', { name: 'Yum for Thai green curry' }));
    await expect(args.onVote).toHaveBeenCalledWith(13, 'yum');
    await userEvent.click(canvas.getByRole('button', { name: 'Pick Fish tacos' }));
    await expect(args.onChoose).toHaveBeenCalledWith(11);
  },
};

export const Chosen: Story = {
  args: {
    night: {
      ...VOTING_NIGHT,
      dinner: {
        date: VOTING_NIGHT.date,
        meal: VOTING_NIGHT.options[0]?.meal ?? null,
        note: null,
        prepMinutes: null,
        cookMinutes: null,
      },
      options: VOTING_NIGHT.options.map((option, i) => ({ ...option, chosen: i === 0 })),
    },
  },
};

export const WithSuggestion: Story = {
  args: {
    night: EMPTY_NIGHT,
    suggestion: {
      meal: { id: 4, name: 'Thai green curry', tags: [], coverPhotoPath: null },
      lastEatenOn: CURRY.lastEatenOn,
      timesEaten: 2,
      usualMinutes: 35,
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Last had 3 days ago · usually 35 min')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Plan it' }));
    await expect(args.onUseSuggestion).toHaveBeenCalled();
  },
};

export const OutOfSuggestions: Story = {
  args: { night: EMPTY_NIGHT, suggestion: null },
};

/** A stacked card (phones): clearing the dinner is the ✕ in the card's top-right corner. */
export const ClearOnPhone: Story = {
  decorators: [(Story) => <div className="w-[22rem]">{Story()}</div>],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    // One clear button at a time: the corner ✕ here, the labelled one in a desktop row.
    const clear = canvas.getByRole('button', { name: 'Clear Tuesday’s dinner' });
    await expect(clear).not.toHaveTextContent('Clear');
    await userEvent.click(clear);
    await expect(args.onClearDinner).toHaveBeenCalled();
  },
};

/** A night with only a note ("eating out"): a note icon stands where the photo would be. */
export const NoteOnly: Story = {
  args: {
    night: {
      ...PLANNED_NIGHT,
      dinner: {
        date: PLANNED_NIGHT.date,
        meal: null,
        note: 'Pizza night out with friends',
        prepMinutes: null,
        cookMinutes: null,
      },
    },
  },
};

/**
 * A row of the desktop week (the agenda): day, plan and labelled actions side by side, with
 * the dinner's Clear among the actions.
 */
export const AgendaRow: Story = {
  args: { night: VOTING_NIGHT },
  decorators: [(Story) => <div className="w-[64rem]">{Story()}</div>],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/options? to vote on/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add options for Wednesday' }));
    await expect(args.onAddOptions).toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Pick Fish tacos' })).toBeVisible();
  },
};

export const AgendaRowPlanned: Story = {
  decorators: [(Story) => <div className="w-[64rem]">{Story()}</div>],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const clear = canvas.getByRole('button', { name: 'Clear Tuesday’s dinner' });
    await expect(clear).toHaveTextContent('Clear');
    await userEvent.click(clear);
    await expect(args.onClearDinner).toHaveBeenCalled();
  },
};

/** Very narrow (a small phone): photo on top, icon-only actions that keep their names. */
export const Narrow: Story = {
  args: { night: VOTING_NIGHT },
  decorators: [(Story) => <div className="w-64">{Story()}</div>],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Shuffle a meal for Wednesday' }));
    await expect(args.onShuffle).toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Pick Fish tacos' })).toBeVisible();
  },
};

/** Tonight's dinner: log prep and cooking separately, from common times or exact minutes. */
export const LogTimes: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'How long did it take? Log Tuesday’s times' }),
    );
    // The dialog renders outside the story's root.
    const dialog = within(await within(document.body).findByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Prep: 15 min' }));
    await userEvent.type(dialog.getByLabelText('Cooking minutes'), '35');
    await userEvent.click(dialog.getByRole('button', { name: 'Save times' }));
    await expect(args.onLogTimes).toHaveBeenCalledWith({ prepMinutes: 15, cookMinutes: 35 });
  },
};

/** Only the cooking time is known: prep stays unlogged. */
export const LogCookingOnly: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /How long did it take\?/ }));
    const dialog = within(await within(document.body).findByRole('dialog'));
    // Nothing entered yet: asks for at least one time.
    await userEvent.click(dialog.getByRole('button', { name: 'Save times' }));
    await expect(dialog.getByRole('alert')).toHaveTextContent(
      'prep time, the cooking time, or both',
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Cooking: 30 min' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Save times' }));
    await expect(args.onLogTimes).toHaveBeenCalledWith({ prepMinutes: null, cookMinutes: 30 });
  },
};

/** Times logged already show on the card, and can be changed or removed. */
export const TimesLogged: Story = {
  args: {
    night: {
      ...PLANNED_NIGHT,
      dinner: PLANNED_NIGHT.dinner && { ...PLANNED_NIGHT.dinner, prepMinutes: 20, cookMinutes: 75 },
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /Prep 20 min · Cook 1 hr 15 min/ }));
    const dialog = within(await within(document.body).findByRole('dialog'));
    await expect(dialog.getByLabelText('Prep minutes')).toHaveValue(20);
    await expect(dialog.getByLabelText('Cooking minutes')).toHaveValue(75);
    await userEvent.click(dialog.getByRole('button', { name: 'Remove times' }));
    await expect(args.onLogTimes).toHaveBeenCalledWith({ prepMinutes: null, cookMinutes: null });
  },
};

/** A night still to come: nothing to log yet. */
export const NotCookedYet: Story = {
  args: {
    night: {
      ...PLANNED_NIGHT,
      date: '2026-11-26',
      dinner: PLANNED_NIGHT.dinner && { ...PLANNED_NIGHT.dinner, date: '2026-11-26' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: /how long/i })).not.toBeInTheDocument();
  },
};
