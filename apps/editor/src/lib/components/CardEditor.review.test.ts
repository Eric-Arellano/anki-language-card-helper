// @vitest-environment jsdom
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addComment,
  addVariant,
  CARDS_FOR_DAG,
  fillDag,
  input,
  noteField,
  pressCmdEnter,
  renderEditor,
  renderWithoutKey,
  saveBar,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests, saveRequests } from './testing/requests-made.ts';
import { ankiIsSetUp, stubAddon } from './testing/stub-addon.ts';

async function fillVariant1(prompt: string, answer: string) {
  await addVariant();
  await typeInto(noteField('Variant 1: English prompt'), prompt);
  await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), answer);
}

function changedFields(): string[] {
  return [...document.querySelectorAll('dt')].map(
    (term) => term.parentElement?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  );
}

describe('CardEditor', () => {
  describe('reviewing a new word', () => {
    test('names the cards adding it makes', async () => {
      await renderWithoutKey();
      await fillDag();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
    });

    test("names a variant's card once its prompt and answer are filled", async () => {
      await renderWithoutKey();
      await fillDag();
      await fillVariant1('fish (plural)', 'דָּגִים');
      await pressCmdEnter();
      expect(
        screen.getByText(
          wholeText('Adding דג will make four cards: Reading, Writing, Listening, and Variant 1.'),
        ),
      ).toBeTruthy();
    });
  });

  describe('with a card type turned off', () => {
    test.each<[OptionalCardType, string]>([
      ['Writing', 'Adding דג will make two cards: Reading and Listening.'],
      ['Listening', 'Adding דג will make two cards: Reading and Writing.'],
    ])('leaves %s out of a new word', async (cardType, message) => {
      const requests = stubAddon();
      renderEditor({ claude: { kind: 'noKey' }, cardTypesOff: [cardType] });
      await fillDag();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(message))).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: [cardType] },
      ]);
    });

    test('suspends nothing of a type the word makes no card of', async () => {
      const requests = stubAddon();
      renderEditor({ claude: { kind: 'noKey' }, cardTypesOff: ['Listening'] });
      await fillDag();
      await typeInto(input('Hebrew word, with niqqud'), '');
      await pressCmdEnter();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: [] },
      ]);
    });

    test('leaves it out of an edit that makes the card', async () => {
      const kelev = kelevNote({ 'Word pointed': '', Audio: '' });
      const requests = stubAddon({ notes: [kelev] });
      renderEditor({ openedNote: kelev, claude: { kind: 'noKey' }, cardTypesOff: ['Listening'] });
      await typeInto(input('Hebrew word, with niqqud'), 'כֶּלֶב');
      await pressCmdEnter();
      expect(screen.queryByText(/^Saving will also make/)).toBeNull();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: ['Listening'] },
      ]);
    });
  });

  describe('reviewing the first word', () => {
    const DECK_IS_MADE = 'This is your first word, so Anki will also make a deck named “Hebrew”.';

    async function reviewDag(makesDeck: boolean) {
      stubAddon({ setup: () => ({ ...ankiIsSetUp, makesDeck }) });
      renderEditor({ claude: { kind: 'noKey' } });
      await fillDag();
      await pressCmdEnter();
    }

    test('says that Anki will also make the deck', async () => {
      await reviewDag(true);
      expect(screen.getByText(DECK_IS_MADE)).toBeTruthy();
    });

    test('says nothing of a deck Anki already has', async () => {
      await reviewDag(false);
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      expect(screen.queryByText(DECK_IS_MADE)).toBeNull();
    });
  });

  describe('reviewing an edit', () => {
    test('shows a row per side of each change: Added, Removed, or Before and After', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), 'hound');
      const images = screen.getByRole('group', { name: 'Images' });
      await fireEvent.click(within(images).getByRole('button', { name: 'Remove image 1' }));
      await addComment();
      await typeInto(noteField('Comments'), 'Barks.');
      await pressCmdEnter();
      expect(changedFields()).toEqual([
        'Meanings Before: dog After: hound',
        'Images Removed: Image: dog-on-a-beach.jpg',
        'Comments Added: Barks.',
      ]);
    });

    test('names a card that saving adds', async () => {
      const kelev = kelevNote({ 'Variant 1 prompt': '', 'Variant 1 answer': '' });
      await renderWithoutKey(kelev);
      await fillVariant1('female dog', 'כַּלְבָּה');
      await pressCmdEnter();
      expect(screen.getByText('Saving will also make one card: Variant 1.')).toBeTruthy();
    });

    test('names no card when saving adds none', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      expect(screen.queryByText(/^Saving will also make/)).toBeNull();
    });
  });

  describe('after adding', () => {
    function button(name: string) {
      return saveBar().getByRole('button', { name });
    }

    test('leads with Next word until the word changes', async () => {
      const requests = await renderWithoutKey();
      await fillDag();
      await pressCmdEnter();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
      expect(button('Next word').className).toContain('button-primary');
      expect(button('Save').className).not.toContain('button-primary');

      await typeInto(input('English meaning'), 'fishes');
      expect(button('Save').className).toContain('button-primary');
      expect(button('Next word').className).not.toContain('button-primary');
    });
  });
});
