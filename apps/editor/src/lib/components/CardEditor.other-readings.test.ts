// @vitest-environment jsdom
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  choosePartOfSpeech,
  choosePreposition,
  fillInputs,
  noteField,
  pickEntry,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { foundInDictionary } from './testing/stub-addon.ts';

const book = realEntry('ספר', 'noun');
const toCount = realEntry('ספר', 'verb');
const toEat = realEntry('אכל', 'verb');

const ASKS_FOR_A_HINT = wholeText('Write a hint, because ספר could also be read as:');
const TO_COUNT = wholeText('סָפַר, the past tense of “to count”');

describe('CardEditor', () => {
  describe('for the reading hint', () => {
    test('asks for a hint while the word has another reading', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      const notice = await screen.findByText(ASKS_FOR_A_HINT);
      expect(notice.closest('.text-amber-400')).toBeTruthy();
      expect(screen.getByText(TO_COUNT)).toBeTruthy();

      await typeInto(noteField('Reading hint'), 'קראתי ספר');
      const reminder = screen.getByText("Make sure your hint doesn't also fit:");
      expect(reminder.closest('.text-amber-400')).toBeNull();
      expect(screen.getByText(TO_COUNT)).toBeTruthy();
      expect(screen.queryByText(ASKS_FOR_A_HINT)).toBeNull();
    });

    test('asks for Hebrew only while the hint has English', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Noun');
      const hint = noteField('Reading hint');
      const flag = /Write the “Reading hint” in Hebrew only/;
      expect(screen.queryByText(flag)).toBeNull();

      await typeInto(hint, 'קראתי book');
      expect(screen.getByText(flag).closest('.text-amber-400')).toBeTruthy();
      expect(hint.getAttribute('aria-describedby')).toContain(screen.getByText(flag).id);

      await typeInto(hint, 'קראתי ספר');
      expect(screen.queryByText(flag)).toBeNull();
      expect(hint.getAttribute('aria-describedby')).not.toContain('reading-hint-has-english');
    });

    test('accepts English in the writing hint', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Noun');
      await typeInto(noteField('Writing hint'), 'something you read');
      expect(screen.queryByText(/Write the “Reading hint” in Hebrew only/)).toBeNull();
    });

    test('names no tense for a word that is not a verb', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await fillInputs({ word: 'ספר', pointed: 'סָפַר', gloss: 'to count' });
      await choosePartOfSpeech('Verb');
      expect(await screen.findByText(wholeText('סֵפֶר, “book”'))).toBeTruthy();
    });

    test('lists a verb by its present', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(toEat) });
      await fillInputs({ word: 'אוכל', pointed: 'אֹכֶל', gloss: 'food' });
      await choosePartOfSpeech('Noun');
      expect(
        await screen.findByText(wholeText('אוֹכֵל, the present tense of “to eat”')),
      ).toBeTruthy();
    });

    test('keeps the notice when a meaning’s preposition is chosen', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await fillInputs({ word: 'ספר', pointed: 'סָפַר', gloss: 'to count' });
      await choosePartOfSpeech('Verb');
      await screen.findByText(ASKS_FOR_A_HINT);

      await choosePreposition('to count', 'אֶת');
      expect(screen.getByText(ASKS_FOR_A_HINT)).toBeTruthy();
    });

    test('says nothing while the word has no other reading', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book) });
      await pickEntry(book);
      await outlastTypingPause();
      expect(screen.queryByText(ASKS_FOR_A_HINT)).toBeNull();
    });

    describe('without niqqud', () => {
      test('finds the word’s own entry by its English', async () => {
        await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
        await fillInputs({ word: 'ספר', pointed: '', gloss: 'ledger' });
        await choosePartOfSpeech('Noun');
        await outlastTypingPause();
        expect(screen.queryByText(ASKS_FOR_A_HINT)).toBeNull();

        await fillInputs({ word: 'ספר', pointed: '', gloss: 'book' });
        expect(await screen.findByText(TO_COUNT)).toBeTruthy();
      });
    });

    describe('for a word being edited', () => {
      test('shows the other readings without a pick', async () => {
        const note = kelevNote({
          Word: 'ספר',
          'Word pointed': 'סֵפֶר',
          Meanings: 'book',
          'Part of speech': 'noun',
          'Reading hint': 'קראתי ספר',
        });
        await renderConnectedEditor(
          { lookup: foundInDictionary(book, toCount), notes: [note] },
          note,
        );
        expect(await screen.findByText("Make sure your hint doesn't also fit:")).toBeTruthy();
        expect(screen.getByText(TO_COUNT)).toBeTruthy();
      });
    });

    describe('when the lookup fails', () => {
      test('says so at the field', async () => {
        await renderConnectedEditor({ lookup: new AddonError({ details: 'Oops.' }, 500) });
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });
        await choosePartOfSpeech('Noun');
        expect(
          await screen.findByText(/couldn't look up what else this word could be without niqqud/),
        ).toBeTruthy();
      });
    });
  });
});
