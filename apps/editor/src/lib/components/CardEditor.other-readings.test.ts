// @vitest-environment jsdom
import { NO_READING_HINT } from '@anki-hebrew/card/reading-hint/reading-hint.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { FIELD_HELP } from '#lib/field-help.ts';
import { loadedNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addButton,
  addToDeck,
  chooseNoun,
  choosePartOfSpeech,
  descriptions,
  fillInputs,
  input,
  noteField,
  pickEntry,
  pressCmdEnter,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { foundInDictionary } from './testing/stub-addon.ts';

const book = realEntry('ספר', 'noun');
const barber = realEntry('ספר', 'noun', 'סַפָּר');
const toCount = realEntry('ספר', 'verb');
const toEat = realEntry('אכל', 'verb');
const toAsk = realEntry('שאל', 'verb');

const ASKS_FOR_A_HINT = "Write a hint, use the card helper's draft, or choose “No hint needed”.";
const LISTS_THE_READINGS = wholeText('Without niqqud, ספר could also be read as:');
const DRAFT = 'a noun, not a verb';
const USE_THE_DRAFT = `Use the draft: ${DRAFT}`;
const TO_COUNT = wholeText('סָפַר, the past tense of “to count”');
const TO_COUNT_BOX = { name: 'סָפַר, the past tense of “to count”' };

describe('CardEditor', () => {
  describe('for the reading hint', () => {
    test('drafts one for a word with another reading, and lists the reading', async () => {
      const requests = await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      expect(await screen.findByText(LISTS_THE_READINGS)).toBeTruthy();
      expect(screen.getByText(TO_COUNT)).toBeTruthy();
      expect(noteField('Reading hint').value).toBe(DRAFT);
      expect(descriptions(noteField('Reading hint'))).toEqual(['Your card will show this hint.']);
      expect(await addToDeck(requests)).toMatchObject({ fields: { 'Reading hint': DRAFT } });
    });

    test('leaves out a reading that the learner unchecks', async () => {
      const requests = await renderConnectedEditor({
        lookup: foundInDictionary(book, toCount, barber),
      });
      await pickEntry(book);
      const barberBox = await screen.findByRole('checkbox', { name: 'סַפָּר, “barber”' });
      expect(noteField('Reading hint').value).toBe('a noun, not “barber”');
      await fireEvent.click(barberBox);
      expect(noteField('Reading hint').value).toBe(DRAFT);
      expect(await addToDeck(requests)).toMatchObject({ fields: { 'Reading hint': DRAFT } });
    });

    test('adds a word without a hint once the learner unchecks every reading', async () => {
      const requests = await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      await fireEvent.click(await screen.findByRole('checkbox', TO_COUNT_BOX));
      expect(noteField('Reading hint').value).toBe('');
      expect(descriptions(noteField('Reading hint'))).toEqual(['Your card will show no hint.']);
      expect(await addToDeck(requests)).toMatchObject({
        fields: { 'Reading hint': NO_READING_HINT },
      });
    });

    test('has the learner check their own against each reading', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      await screen.findByText(LISTS_THE_READINGS);
      await typeInto(noteField('Reading hint'), 'קראתי ספר');
      expect(descriptions(noteField('Reading hint'))).toEqual([
        "Your card will show this hint. Make sure your hint doesn't also fit the other words.",
      ]);
      expect(screen.getByText(TO_COUNT)).toBeTruthy();
      expect(screen.queryByRole('checkbox', TO_COUNT_BOX)).toBeNull();

      await fireEvent.click(screen.getByRole('button', { name: USE_THE_DRAFT }));
      expect(noteField('Reading hint').value).toBe(DRAFT);
      expect(screen.getByRole('checkbox', TO_COUNT_BOX)).toBeTruthy();
    });

    test('won’t add the word once it is cleared, until the draft is put back', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      await screen.findByText(LISTS_THE_READINGS);
      await typeInto(noteField('Reading hint'), '');
      expect(screen.getByText(ASKS_FOR_A_HINT)).toBeTruthy();
      expect(addButton().disabled).toBe(true);
      expect(screen.getByText(wholeText('Still needed: reading hint'))).toBeTruthy();

      await fireEvent.click(screen.getByRole('button', { name: USE_THE_DRAFT }));
      expect(noteField('Reading hint').value).toBe(DRAFT);
      // The button is gone, so the focus moves to what it filled.
      expect(document.activeElement).toBe(noteField('Reading hint'));
      expect(addButton().disabled).toBe(false);
    });

    test('takes “No hint needed” in place of a cleared hint', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await pickEntry(book);
      await screen.findByText(LISTS_THE_READINGS);
      await typeInto(noteField('Reading hint'), '');
      await fireEvent.click(screen.getByRole('button', { name: 'No hint needed' }));
      expect(document.activeElement).toBe(noteField('Reading hint'));
      expect((screen.getByRole('checkbox', TO_COUNT_BOX) as HTMLInputElement).checked).toBe(false);
      expect(addButton().disabled).toBe(false);
    });

    test('won’t add the word until its readings are looked up', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await fillInputs({ word: 'ספר', wordPointed: 'סֵפֶר', gloss: 'book' });
      await chooseNoun('Masculine');
      expect(addButton().disabled).toBe(true);
      expect(addButton().title).toBe('Checking whether your word needs a hint.');
      await waitFor(() => expect(addButton().disabled).toBe(false));
      expect(noteField('Reading hint').value).toBe(DRAFT);
    });

    describe('for a word from Anki without one', () => {
      test('won’t save other changes until it has one', async () => {
        const kelev = loadedNote('כלב');
        const fields = {
          ...kelev.fields,
          Word: 'ספר',
          'Word pointed': 'סֵפֶר',
          Meanings: 'book',
          'Part of speech': 'noun',
        };
        await renderConnectedEditor(
          { lookup: foundInDictionary(book, toCount) },
          { ...kelev, fields: { ...fields, 'Reading hint': '' } },
        );
        const useTheDraft = await screen.findByRole('button', { name: USE_THE_DRAFT });
        expect(noteField('Reading hint').value).toBe('');
        await typeInto(input('English meaning'), 'a book');
        const save = screen.getByRole('button', { name: 'Check and save' }) as HTMLButtonElement;
        expect(save.disabled).toBe(true);
        expect(screen.getByText(wholeText('Still needed: reading hint'))).toBeTruthy();

        await fireEvent.click(useTheDraft);
        await waitFor(() => expect(save.disabled).toBe(false));
      });
    });

    describe('for a word from Anki whose card shows no hint', () => {
      test('never shows the markup that says so, at the field or in the review', async () => {
        const kelev = loadedNote('כלב');
        const fields = {
          ...kelev.fields,
          Word: 'ספר',
          'Word pointed': 'סֵפֶר',
          Meanings: 'book',
          'Part of speech': 'noun',
          'Reading hint': NO_READING_HINT,
        };
        await renderConnectedEditor(
          { lookup: foundInDictionary(book, toCount) },
          { ...kelev, fields },
          { kind: 'noKey' },
        );
        await fireEvent.click(await screen.findByRole('checkbox', TO_COUNT_BOX));
        const section = screen.getByRole('region', { name: 'Reading hint' });
        expect(section.textContent).not.toContain('no-hint');
        await pressCmdEnter();
        expect(screen.getByText(wholeText('Before: No hint'))).toBeTruthy();
        expect(screen.getByText(wholeText(`After: ${DRAFT}`))).toBeTruthy();
      });
    });

    test('names no tense for a word that is not a verb', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
      await fillInputs({ word: 'ספר', wordPointed: 'סָפַר', gloss: 'to count' });
      await choosePartOfSpeech('Verb');
      expect(await screen.findByText(wholeText('סֵפֶר, “book”'))).toBeTruthy();
    });

    test('lists a verb by its present', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(toEat) });
      await fillInputs({ word: 'אוכל', wordPointed: 'אֹכֶל', gloss: 'food' });
      await choosePartOfSpeech('Noun');
      expect(
        await screen.findByText(wholeText('אוֹכֵל, the present tense of “to eat”')),
      ).toBeTruthy();
    });

    test('lists a verb by its past for “she”', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(toAsk) });
      await fillInputs({ word: 'שאלה', wordPointed: 'שְׁאֵלָה', gloss: 'question' });
      await choosePartOfSpeech('Noun');
      expect(
        await screen.findByText(
          wholeText('שָׁאֲלָה, the past tense of “to ask (a question), to query” for “she”'),
        ),
      ).toBeTruthy();
    });

    test('has no section while the word has no other reading', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(book) });
      await pickEntry(book);
      await outlastTypingPause();
      expect(screen.queryByRole('region', { name: 'Reading hint' })).toBeNull();
    });

    test('shows a hint typed in Anki on a word that needs none', async () => {
      const kelev = loadedNote('כלב');
      await renderConnectedEditor(
        {},
        {
          ...kelev,
          fields: { ...kelev.fields, 'Part of speech': 'noun', 'Reading hint': 'כלב נובח' },
        },
      );
      expect(noteField('Reading hint').value).toBe('כלב נובח');
      expect(descriptions(noteField('Reading hint'))).toEqual([
        FIELD_HELP.readingHint.noun.summary,
      ]);
    });

    describe('without niqqud', () => {
      test('finds the word’s own entry by its English', async () => {
        await renderConnectedEditor({ lookup: foundInDictionary(book, toCount) });
        await fillInputs({ word: 'ספר', wordPointed: '', gloss: 'book' });
        await choosePartOfSpeech('Noun');
        expect(await screen.findByText(TO_COUNT)).toBeTruthy();
      });
    });

    describe('when the lookup fails', () => {
      test('says so at the field', async () => {
        await renderConnectedEditor({ lookup: new AddonError({ details: 'Oops.' }, 500) });
        await fillInputs({ word: 'ספר', wordPointed: 'סֵפֶר', gloss: 'book' });
        await choosePartOfSpeech('Noun');
        expect(
          await screen.findByText(/couldn't look up what else this word could be without niqqud/),
        ).toBeTruthy();
      });
    });
  });
});
