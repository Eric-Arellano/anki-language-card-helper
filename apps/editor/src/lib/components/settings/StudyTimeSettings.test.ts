// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { StudyTime } from '#lib/api/anki/study-time.ts';
// Before the component, since `stub-addon.ts` mocks modules.
import { type AddonReplies, heldReply, stubAddon, tenMinutesADay } from '../testing/stub-addon.ts';
import StudyTimeSettings from './StudyTimeSettings.svelte';

const ownNumbers: StudyTime = {
  ...tenMinutesADay,
  inUse: { kind: 'ownNumbers', newCards: 1, reviews: 200 },
};

async function renderStudyTime(replies: AddonReplies = {}) {
  const requests = stubAddon(replies);
  render(StudyTimeSettings);
  await screen.findByRole('group', { name: 'About how long do you want to study each day?' });
  return requests;
}

function choice(name: string) {
  return screen.getByRole('radio', { name }) as HTMLInputElement;
}

function choices() {
  return screen.getAllByRole('radio').map((radio) => ({
    name: radio.closest('label')?.textContent?.trim(),
    checked: (radio as HTMLInputElement).checked,
  }));
}

describe('StudyTimeSettings', () => {
  test('shows the choice Anki follows, and what it means', async () => {
    await renderStudyTime();
    expect(choices()).toEqual([
      { name: '5 minutes', checked: false },
      { name: '10 minutes', checked: true },
    ]);
    expect(
      screen.getByText(
        "Each day, Anki will show you up to 5 new cards, and bring back up to 50 cards you've studied before.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
  });

  test('saves a time as it is chosen, and says so once Anki has it', async () => {
    const { reply, send } = heldReply<Response>();
    const requests = await renderStudyTime({ chooseStudyTime: reply });
    await fireEvent.click(choice('5 minutes'));
    expect(choice('5 minutes').checked).toBe(true);
    expect(screen.getByText(/up to 3 new cards, and bring back up to 30 cards/)).toBeTruthy();
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
    send(Response.json(null));
    expect(await screen.findByText('✓ Saved in Anki.')).toBeTruthy();
    expect(requests.slice(1)).toEqual([
      { method: 'POST', path: '/api/anki/study-time', body: { minutes: 5 } },
    ]);
  });

  test('stops saying so while Anki saves another', async () => {
    const { reply } = heldReply<Response>();
    await renderStudyTime({
      chooseStudyTime: (body) => (body.minutes === 5 ? Response.json(null) : reply(body)),
    });
    await fireEvent.click(choice('5 minutes'));
    await screen.findByText('✓ Saved in Anki.');
    await fireEvent.click(choice('10 minutes'));
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
  });

  test('shows numbers that match no choice, until the learner chooses a time', async () => {
    await renderStudyTime({ studyTime: () => ownNumbers });
    expect(choices()).toEqual([
      { name: '5 minutes', checked: false },
      { name: '10 minutes', checked: false },
      { name: 'As set in Anki', checked: true },
    ]);
    expect(screen.getByText(/up to 1 new card, and bring back up to 200 cards/)).toBeTruthy();
    await fireEvent.click(choice('10 minutes'));
    expect(choices()).toEqual([
      { name: '5 minutes', checked: false },
      { name: '10 minutes', checked: true },
    ]);
  });

  test('puts back what was chosen when Anki fails to save, and says so', async () => {
    await renderStudyTime({
      studyTime: () => ownNumbers,
      chooseStudyTime: () => Response.json({ details: 'OSError' }, { status: 500 }),
    });
    await fireEvent.click(choice('5 minutes'));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't change your study time\. /,
    );
    await waitFor(() => expect(choice('As set in Anki').checked).toBe(true));
    expect(choice('5 minutes').checked).toBe(false);
  });

  test('says when it cannot be read, and offers no choice', async () => {
    stubAddon({ studyTime: () => Response.json({ details: 'OSError' }, { status: 500 }) });
    render(StudyTimeSettings);
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't read your study time from Anki\. /,
    );
    expect(screen.queryByRole('radio')).toBeNull();
  });

  test('shows nothing before there is a deck to study', async () => {
    const requests = stubAddon({ studyTime: () => null });
    const { container } = render(StudyTimeSettings);
    await waitFor(() => expect(requests).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve));
    expect(container.textContent).toBe('');
  });
});
