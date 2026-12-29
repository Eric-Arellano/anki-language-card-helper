// @vitest-environment jsdom
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { screen } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { loadedNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  choosePartOfSpeech,
  choosePreposition,
  fillInputs,
  input,
  noteField,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';
import { ankiSearches } from './testing/requests-made.ts';

describe('CardEditor', () => {
  describe('for the writing hint', () => {
    const mechonit = noteInfo('מכונית');
    const otoSearch = String.raw`"note:Hebrew" "Meanings:re:\bcar\b"`;

    async function fillOto() {
      await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
      await choosePartOfSpeech('Other');
    }

    test('asks for a hint while the deck has another word for the English', async () => {
      const requests = await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillOto();
      const listed = await screen.findByText(/also means/);
      expect(listed.textContent?.replace(/\s+/g, ' ').trim()).toBe(
        'מְכוֹנִית also means “car (formal register)”, and has no hint yet.',
      );
      expect(
        screen.getByText(/To tell yours apart, write a hint/).closest('.text-amber-400'),
      ).toBeTruthy();
      expect(ankiSearches(requests)).toContain(otoSearch);

      await typeInto(noteField('Writing hint'), 'slang');
      expect(screen.getByText('Make sure your hint tells your word apart from:')).toBeTruthy();
      expect(screen.queryByText(/To tell yours apart, write a hint/)).toBeNull();
    });

    test('only reminds while the meaning tells the words apart', async () => {
      await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car (informal register)' });
      await choosePartOfSpeech('Other');
      const listed = await screen.findByText(/also means/);
      expect(listed.textContent?.replace(/\s+/g, ' ').trim()).toBe(
        'מְכוֹנִית also means “car (formal register)”, and has no hint yet.',
      );
      const reminder = screen.getByText(/Make sure your English meaning/);
      expect(reminder.closest('.text-amber-400')).toBeNull();

      await typeInto(noteField('Writing hint'), 'slang');
      expect(screen.getByText('Make sure your hint tells your word apart from:')).toBeTruthy();
    });

    test("shows the other word's hint", async () => {
      await renderConnectedEditor({
        foundByMeaning: [
          {
            ...mechonit,
            fields: { ...mechonit.fields, 'Writing hint': { value: 'formal', order: 4 } },
          },
        ],
      });
      await fillOto();
      expect((await screen.findByText(/also means/)).textContent).toContain(
        'with the hint “formal”.',
      );
    });

    test('says nothing while the deck has no other word for the English', async () => {
      const requests = await renderConnectedEditor();
      await fillOto();
      await vi.waitFor(() => expect(ankiSearches(requests)).toContain(otoSearch));
      // The reply lands after the request is made.
      await new Promise((resolve) => setTimeout(resolve));
      expect(screen.queryByText(/also means/)).toBeNull();
    });

    describe('when a verb meaning’s preposition is chosen', () => {
      test('keeps the notice, without searching again', async () => {
        const requests = await renderConnectedEditor({ foundByMeaning: [mechonit] });
        await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
        await choosePartOfSpeech('Verb');
        await screen.findByText(/also means/);

        await choosePreposition('car', 'אֶת');
        expect(screen.getByText(/also means/)).toBeTruthy();
        await outlastTypingPause();
        expect(ankiSearches(requests).filter((query) => query === otoSearch)).toHaveLength(1);
      });
    });

    test('leaves out the note being edited', async () => {
      const oto = loadedNote('אוטו');
      await renderConnectedEditor(
        { foundByMeaning: [noteInfo('אוטו'), mechonit], notes: [oto] },
        oto,
      );
      await choosePartOfSpeech('Other');
      expect((await screen.findAllByText(/also means/)).map((item) => item.textContent)).toEqual([
        expect.stringContaining('מְכוֹנִית'),
      ]);
    });

    test('leaves out the word once it is added', async () => {
      const foundByMeaning = [mechonit];
      const requests = await renderConnectedEditor({ foundByMeaning });
      await fillOto();
      await addToDeck(requests);

      // The stub gives each note it adds this id.
      foundByMeaning.push({ ...noteInfo('אוטו'), noteId: 1 });
      // Another word, so that only its id says that the note is this one.
      await typeInto(input('Hebrew word, without niqqud'), 'רכב');
      await outlastTypingPause();
      expect((await screen.findAllByText(/also means/)).map((item) => item.textContent)).toEqual([
        expect.stringContaining('מְכוֹנִית'),
      ]);
    });
  });
});
