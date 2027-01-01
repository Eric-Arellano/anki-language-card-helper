// @vitest-environment jsdom
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import type { HeldCards } from '#lib/api/anki/notes.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addComment,
  addTrickyForm,
  CARDS_FOR_DAG,
  fillDag,
  input,
  noteField,
  pickEntry,
  pressCmdEnter,
  readingsLookedUp,
  renderConnectedEditor,
  renderEditor,
  renderWithoutKey,
  saveBar,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests, checkRequests, saveRequests } from './testing/requests-made.ts';
import { ankiIsSetUp, foundInDictionary, stubAddon } from './testing/stub-addon.ts';

async function fillTrickyForm1(prompt: string, answer: string) {
  await addTrickyForm();
  await typeInto(noteField('Tricky form 1: English prompt'), prompt);
  await typeInto(noteField('Tricky form 1: Hebrew answer, with niqqud'), answer);
}

function changedFields(): string[] {
  return [...document.querySelectorAll('dt')].map(
    (term) => term.parentElement?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  );
}

function cardCheckbox(cardType: string) {
  return saveBar().getByRole<HTMLInputElement>('checkbox', {
    name: new RegExp(`^${cardType}`),
  });
}

describe('CardEditor', () => {
  describe('with a card type turned off', () => {
    test('leaves it out of a new word', async () => {
      const requests = stubAddon();
      renderEditor({ claude: { kind: 'noKey' }, cardTypesOffForNewWords: ['Writing'] });
      await fillDag();
      await pressCmdEnter();
      expect(
        screen.getByText(wholeText('Adding דג will make two cards: Reading and Listening.')),
      ).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: ['Writing'] },
      ]);
    });
  });

  describe('leaving out a card of a new word', () => {
    test('takes opening the choice, and holds for this word', async () => {
      const requests = await renderWithoutKey();
      await fillDag();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      await fireEvent.click(saveBar().getByRole('button', { name: 'Change cards' }));
      expect(document.activeElement).toBe(cardCheckbox('Writing'));
      expect(cardCheckbox('Listening').checked).toBe(true);
      await fireEvent.click(cardCheckbox('Writing'));
      // Reopening the review shows the choice as the line.
      await fireEvent.click(saveBar().getByRole('button', { name: 'Cancel' }));
      await pressCmdEnter();
      expect(
        screen.getByText(wholeText('Adding דג will make two cards: Reading and Listening.')),
      ).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: ['Writing'] },
      ]);
    });

    test('is offered at once for a rare word, which starts without its Writing card', async () => {
      const requests = await renderConnectedEditor(
        { lookup: foundInDictionary(realEntry('טלגרף', 'verb')) },
        undefined,
        { kind: 'noKey' },
      );
      await pickEntry(realEntry('טלגרף', 'verb'));
      await readingsLookedUp();
      await pressCmdEnter();
      expect(
        saveBar().getByText(
          wholeText(
            'Wiktionary marks every meaning of לטלגרף as rare or old. You may only need to understand the word.',
          ),
        ),
      ).toBeTruthy();
      expect(cardCheckbox('Writing').checked).toBe(false);
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        { cardTypesToSuspend: ['Writing'] },
      ]);
    });
  });

  describe('the shortcut', () => {
    test('is Ctrl+Enter too, but never Enter alone', async () => {
      await renderWithoutKey();
      await fillDag();
      await readingsLookedUp();
      await fireEvent.keyDown(window, { key: 'Enter' });
      expect(screen.queryByRole('button', { name: 'Add to deck' })).toBeNull();
      await fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
      expect(screen.getByRole('button', { name: 'Add to deck' })).toBeTruthy();
    });

    test('is on the button, as the learner’s computer names it', async () => {
      vi.stubGlobal('navigator', { userAgent: 'Windows NT 10.0' });
      await renderWithoutKey();
      expect(screen.getByRole('button', { name: 'Add' }).textContent).toContain('Ctrl+Enter');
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

    test('says when only the formatting changes', async () => {
      await renderWithoutKey(kelevNote({ Comments: 'Barks.' }));
      await typeInto(noteField('Comments'), '<i>Barks.</i>');
      await pressCmdEnter();
      expect(changedFields()).toEqual(['Comments Only the formatting will change, not the words.']);
    });

    test('names a card that saving adds', async () => {
      const kelev = kelevNote({ 'Tricky form 1 prompt': '', 'Tricky form 1 answer': '' });
      await renderWithoutKey(kelev);
      await fillTrickyForm1('female dog', 'כַּלְבָּה');
      await pressCmdEnter();
      expect(screen.getByText('Saving will also make one card: Tricky form 1.')).toBeTruthy();
    });
  });

  describe('changing the cards of a word in the deck', () => {
    const KELEV_CARDS =
      'You study כלב with four cards: Reading, Writing, Listening, and Tricky form 1.';

    async function openKelev(heldCards: HeldCards) {
      const kelev = kelevNote();
      const requests = stubAddon({ notes: [kelev], heldCards: () => heldCards });
      renderEditor({ openedNote: kelev });
      await fireEvent.click(await saveBar().findByRole('button', { name: 'Change cards' }));
      return requests;
    }

    test('saves the cards alone, without paying for a check', async () => {
      const requests = await openKelev({ Reading: true, Writing: false, Listening: true });
      expect(document.activeElement).toBe(cardCheckbox('Writing'));
      await fireEvent.click(cardCheckbox('Writing'));
      await fireEvent.click(cardCheckbox('Listening'));
      expect(saveBar().getByText('Will change: Writing card, Listening card')).toBeTruthy();
      await pressCmdEnter();
      expect(saveBar().getByText('Saving will turn on the Writing card.')).toBeTruthy();
      expect(saveBar().getByText('Saving will turn off the Listening card.')).toBeTruthy();
      expect(saveBar().queryByText('Saving will change these fields in Anki:')).toBeNull();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(checkRequests()).toEqual([]);
      expect(saveRequests(requests).map(({ body }) => body)).toEqual([
        {
          fields: {},
          mod: kelevNote().mod,
          cardTypesToSuspend: ['Listening'],
          cardTypesToUnsuspend: ['Writing'],
          otherNotes: [],
        },
      ]);
    });

    test('still names the word while a required input is blank', async () => {
      await renderWithoutKey(kelevNote());
      await typeInto(input('English meaning'), '');
      expect(await saveBar().findByText(wholeText(KELEV_CARDS))).toBeTruthy();
    });

    test('shows the changed checkboxes again after the review is canceled', async () => {
      await openKelev({ Reading: true, Writing: true, Listening: true });
      await fireEvent.click(cardCheckbox('Writing'));
      await pressCmdEnter();
      await fireEvent.click(saveBar().getByRole('button', { name: 'Cancel' }));
      expect(cardCheckbox('Writing').checked).toBe(false);
    });
  });
});
