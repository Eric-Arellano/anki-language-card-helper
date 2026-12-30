// @vitest-environment jsdom

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
// Before the component, since `stub-addon.ts` mocks modules.
import { type AddonReplies, heldReply, stubAddon } from '../testing/stub-addon.ts';
import CardTypeSettings from './CardTypeSettings.svelte';

function renderCardTypes(cardTypesOff: readonly OptionalCardType[], replies: AddonReplies = {}) {
  const requests = stubAddon(replies);
  // As the page does, so what changes here is what Settings then shows.
  const { rerender } = render(CardTypeSettings, {
    cardTypesOff,
    onchange: (changed) => rerender({ cardTypesOff: changed }),
  });
  return requests;
}

function checkbox(cardType: OptionalCardType) {
  return screen.getByRole('checkbox', { name: new RegExp(`^${cardType}`) }) as HTMLInputElement;
}

function choices() {
  return { Writing: checkbox('Writing').checked, Listening: checkbox('Listening').checked };
}

describe('CardTypeSettings', () => {
  test('turns a card type off as it is unchecked, and says so once Anki has it', async () => {
    const { reply, send } = heldReply<Response>();
    const requests = renderCardTypes([], { turnCardType: () => reply(undefined) });
    expect(choices()).toEqual({ Writing: true, Listening: true });
    await fireEvent.click(checkbox('Listening'));
    expect(choices()).toEqual({ Writing: true, Listening: false });
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
    send(Response.json(null));
    expect(await screen.findByText('✓ Saved in Anki.')).toBeTruthy();
    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/api/anki/card-types-off',
        body: { cardType: 'Listening', on: false },
      },
    ]);
  });

  test('stops saying so while Anki saves another', async () => {
    const { reply } = heldReply<Response>();
    const answers = [Response.json(null), reply(undefined)];
    renderCardTypes([], { turnCardType: () => answers.shift() ?? Response.error() });
    await fireEvent.click(checkbox('Listening'));
    await screen.findByText('✓ Saved in Anki.');
    await fireEvent.click(checkbox('Writing'));
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
  });

  test('turns a card type back on, and leaves the other off', async () => {
    const requests = renderCardTypes(['Writing', 'Listening']);
    await fireEvent.click(checkbox('Listening'));
    expect(choices()).toEqual({ Writing: false, Listening: true });
    expect(requests.map(({ body }) => body)).toEqual([{ cardType: 'Listening', on: true }]);
  });

  test('puts the checkbox back when Anki fails to save, and says so', async () => {
    renderCardTypes(['Writing'], {
      turnCardType: () => Response.json({ details: 'OSError' }, { status: 500 }),
    });
    await fireEvent.click(checkbox('Listening'));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't change your cards\. /,
    );
    await waitFor(() => expect(choices()).toEqual({ Writing: false, Listening: true }));
  });
});
