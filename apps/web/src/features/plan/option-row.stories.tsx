import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ME, MEMBERS, VOTING_NIGHT } from '@/test/sample-data';
import { withRouter } from '@/test/story-router';
import { OptionRow } from './option-row';

const [liked, fine, disliked] = VOTING_NIGHT.options;
if (!liked || !fine || !disliked) throw new Error('sample options missing');

const meta = {
  title: 'Plan/OptionRow',
  component: OptionRow,
  args: {
    option: disliked,
    me: ME,
    members: MEMBERS,
    onVote: fn(),
    onChoose: fn(),
    onRemove: fn(),
  },
  // A container like the night card it sits in; `parameters.phone` makes it phone-width.
  decorators: [
    withRouter,
    (Story, { parameters }) => (
      <div className={parameters['phone'] ? '@container w-[22rem]' : '@container max-w-2xl'}>
        <ul>{Story()}</ul>
      </div>
    ),
  ],
} satisfies Meta<typeof OptionRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Sam said a later date; I haven't voted. */
export const NotVoted: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Sam')).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: 'Mushroom risotto' })).toHaveAttribute(
      'href',
      `/meals/${disliked.meal.id}`,
    );
    await expect(canvas.getByRole('img', { name: 'later date' })).toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Thinking about it for Mushroom risotto' }),
    );
    await expect(args.onVote).toHaveBeenCalledWith('maybe');
    await userEvent.click(canvas.getByRole('button', { name: 'Remove option Mushroom risotto' }));
    await expect(args.onRemove).toHaveBeenCalled();
  },
};

/** Sam and I both said yay. */
export const VotedYay: Story = { args: { option: liked } };

/** I'm thinking about it. */
export const VotedThinking: Story = {
  args: { option: fine },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('button', { name: 'Thinking about it for Thai green curry' }),
    ).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Picked: Story = { args: { option: { ...liked, chosen: true } } };

const LONG_NAME = 'Slow-cooker honey garlic chicken thighs with sesame green beans';

/** On a phone-width card a long name wraps in full, with the buttons beneath it. */
export const LongNameOnPhone: Story = {
  args: { option: { ...disliked, meal: { ...disliked.meal, name: LONG_NAME } } },
  parameters: { phone: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(LONG_NAME)).toBeVisible();
    await expect(canvas.getByRole('button', { name: `Pick ${LONG_NAME}` })).toBeVisible();
  },
};
