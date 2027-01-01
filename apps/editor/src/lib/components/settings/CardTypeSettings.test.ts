// @vitest-environment jsdom

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { CardsInDeck } from '#lib/api/anki/cards.ts';
// Before the component, since `stub-addon.ts` mocks modules.
import { type AddonReplies, heldReply, stubAddon } from '../testing/stub-addon.ts';
import CardTypeSettings from './CardTypeSettings.svelte';

function renderCardTypes(
  cardTypesOffForNewWords: readonly OptionalCardType[],
  replies: AddonReplies = {},
) {
  const requests = stubAddon(replies);
  // As the page does, so what changes here is what Settings then shows.
  const { rerender } = render(CardTypeSettings, {
    cardTypesOffForNewWords,
    onchange: (changed) => rerender({ cardTypesOffForNewWords: changed }),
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
    const requests = renderCardTypes([], { turnCardTypeForNewWords: () => reply(undefined) });
    expect(choices()).toEqual({ Writing: true, Listening: true });
    await fireEvent.click(checkbox('Listening'));
    expect(choices()).toEqual({ Writing: true, Listening: false });
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
    send(Response.json(null));
    expect(await screen.findByText('✓ Saved in Anki.')).toBeTruthy();
    expect(requests.slice(1)).toEqual([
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
    renderCardTypes([], { turnCardTypeForNewWords: () => answers.shift() ?? Response.error() });
    await fireEvent.click(checkbox('Listening'));
    await screen.findByText('✓ Saved in Anki.');
    await fireEvent.click(checkbox('Writing'));
    expect(screen.queryByText('✓ Saved in Anki.')).toBeNull();
  });

  test('turns a card type back on, and leaves the other off', async () => {
    const requests = renderCardTypes(['Writing', 'Listening']);
    await fireEvent.click(checkbox('Listening'));
    expect(choices()).toEqual({ Writing: false, Listening: true });
    expect(requests.slice(1).map(({ body }) => body)).toEqual([
      { cardType: 'Listening', on: true },
    ]);
  });

  test('puts the checkbox back when Anki fails to save, and says so', async () => {
    renderCardTypes(['Writing'], {
      turnCardTypeForNewWords: () => Response.json({ details: 'OSError' }, { status: 500 }),
    });
    await fireEvent.click(checkbox('Listening'));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /^The card helper couldn't change your cards\. /,
    );
    await waitFor(() => expect(choices()).toEqual({ Writing: false, Listening: true }));
  });

  describe('with cards already in the deck', () => {
    const allOn: CardsInDeck = { Writing: { on: 3, off: 0 }, Listening: { on: 2, off: 0 } };
    const listeningOff: CardsInDeck = { ...allOn, Listening: { on: 0, off: 2 } };

    function offers() {
      return screen.queryAllByRole('button').map((button) => button.textContent?.trim());
    }

    test('offers to turn off those of a type that is off, and says so once they are', async () => {
      const { reply, send } = heldReply<CardsInDeck>();
      const requests = renderCardTypes(['Listening'], {
        cardsInDeck: () => allOn,
        turnCardsInDeck: reply,
      });
      const button = (await screen.findByRole('button', {
        name: 'Also turn off 2 Listening cards already in your deck',
      })) as HTMLButtonElement;
      expect(offers()).toHaveLength(1);
      await fireEvent.click(button);
      expect(button.disabled).toBe(true);
      send(listeningOff);
      expect(await screen.findByText('✓ Turned off 2 Listening cards.')).toBeTruthy();
      expect(offers()).toEqual([]);
      expect(requests.slice(1)).toEqual([
        {
          method: 'POST',
          path: '/api/anki/cards-in-deck',
          body: { cardType: 'Listening', on: false },
        },
      ]);
    });

    test('offers to turn them on only after the learner turns their type on', async () => {
      const requests = renderCardTypes(['Listening'], {
        cardsInDeck: () => ({
          Writing: { on: 2, off: 1 },
          Listening: { on: 0, off: 1 },
        }),
      });
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(offers()).toEqual([]);
      await fireEvent.click(checkbox('Listening'));
      const button = await screen.findByRole('button', {
        name: 'Also turn on 1 Listening card already in your deck',
      });
      expect(
        screen.getByText('Any Listening cards you suspended in Anki will come back too.'),
      ).toBeTruthy();
      expect(offers()).toHaveLength(1);
      await fireEvent.click(button);
      expect(await screen.findByText('✓ Turned on 1 Listening card.')).toBeTruthy();
      expect(requests.at(-1)?.body).toEqual({ cardType: 'Listening', on: true });
    });

    test('keeps the offer when Anki fails to change them, and says so', async () => {
      renderCardTypes(['Listening'], {
        cardsInDeck: () => allOn,
        turnCardsInDeck: () => Response.json({ details: 'DBError' }, { status: 500 }),
      });
      await fireEvent.click(await screen.findByRole('button'));
      expect((await screen.findByRole('alert')).textContent).toMatch(
        /^The card helper couldn't change the cards in your deck\. /,
      );
      expect(offers()).toContain('Also turn off 2 Listening cards already in your deck');
    });

    test('says when Anki fails to count them, and still shows the choices', async () => {
      renderCardTypes(['Listening'], {
        cardsInDeck: () => Response.json({ details: 'DBError' }, { status: 500 }),
      });
      expect((await screen.findByRole('alert')).textContent).toMatch(
        /^The card helper couldn't count the cards in your deck\. /,
      );
      expect(choices()).toEqual({ Writing: true, Listening: false });
    });
  });
});
