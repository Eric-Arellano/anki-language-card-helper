// @vitest-environment jsdom

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
// Before the component, since `stub-addon.ts` mocks modules.
import { type AddonReplies, stubAddon } from '../testing/stub-addon.ts';
import CardTypeSettings from './CardTypeSettings.svelte';

function renderSettings(cardTypesOff: readonly OptionalCardType[], replies: AddonReplies = {}) {
  const requests = stubAddon(replies);
  // As the page does, so what changes here is what Settings then shows.
  const onchange = vi.fn((changed: readonly OptionalCardType[]) =>
    rerender({ cardTypesOff: changed }),
  );
  const { rerender } = render(CardTypeSettings, { cardTypesOff, onchange });
  return { requests, onchange };
}

function checkbox(cardType: OptionalCardType) {
  return screen.getByRole('checkbox', { name: cardType }) as HTMLInputElement;
}

describe('CardTypeSettings', () => {
  test.each<[string, OptionalCardType[], OptionalCardType[], boolean]>([
    ['off', ['Writing'], ['Writing', 'Listening'], false],
    ['on', ['Writing', 'Listening'], ['Writing'], true],
  ])('turns a card type %s, and leaves the other', async (_, before, after, on) => {
    const { requests, onchange } = renderSettings(before);
    expect(checkbox('Listening').checked).toBe(!on);
    await fireEvent.click(checkbox('Listening'));
    expect(onchange.mock.calls).toEqual([[after]]);
    expect(checkbox('Listening').checked).toBe(on);
    expect(checkbox('Writing').checked).toBe(false);
    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/api/anki/card-types-off',
        body: { cardType: 'Listening', on },
      },
    ]);
  });

  test('puts the checkbox back when Anki fails to save the choice, and says so', async () => {
    renderSettings([], {
      turnCardType: () => Response.json({ details: 'OSError' }, { status: 500 }),
    });
    await fireEvent.click(checkbox('Listening'));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't save your choice\. /,
    );
    await waitFor(() => expect(checkbox('Listening').checked).toBe(true));
  });
});
