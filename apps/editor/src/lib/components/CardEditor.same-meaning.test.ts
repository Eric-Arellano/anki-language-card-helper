// @vitest-environment jsdom
import type { NoteInfo } from '@anki-hebrew/anki/client.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { meaningsToAnkiFieldHtml } from '@anki-hebrew/card/meanings/html.ts';
import { fireEvent, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  choosePartOfSpeech,
  choosePreposition,
  claudeAnswered,
  clickAdd,
  fillInputs,
  meaningsList,
  pressCmdEnter,
  renderConnectedEditor,
  saveBar,
  typeInto,
  wholeText,
  wordInput,
} from './testing/editor-page.ts';
import { addRequests, ankiSearches, checkRequests, saveRequests } from './testing/requests-made.ts';

const mechonit = noteInfo('מכונית');
const CAR_ALSO_MECHONIT = alsoNaming('car', 'מְכוֹנִית');

function alsoNaming(english: string, word: string): string {
  return meaningsToAnkiFieldHtml([{ english }], new Map([[english, [word]]]));
}

function withMeanings(note: NoteInfo, html: string): NoteInfo {
  return { ...note, fields: { ...note.fields, Meanings: { value: html, order: 3 } } };
}

const NOTICE =
  "Your deck also has מְכוֹנִית for “car”. Each word's Writing card will name the other, like “not מְכוֹנִית”. " +
  'To learn the difference instead, add it to the meaning in brackets, like “boat (small)”.';

async function fillOto() {
  await fillInputs({ word: 'אוטו', wordPointed: 'אוֹטוֹ', gloss: 'car' });
  await choosePartOfSpeech('Other');
}

// A save searches the deck again after a pause, which would reach the next test's add-on.
afterEach(outlastTypingPause);

describe('CardEditor', () => {
  describe('when the deck has another word for the English', () => {
    test('says under the meaning what the card will say, until brackets tell them apart', async () => {
      await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillOto();
      expect(await meaningsList().findByText(wholeText(NOTICE))).toBeTruthy();

      await typeInto(screen.getByLabelText('English meaning'), 'car (any vehicle)');
      expect(meaningsList().queryByText(/Your deck also has/)).toBeNull();
      expect(
        meaningsList().getByText('Make sure your brackets tell your word apart from:'),
      ).toBeTruthy();
      expect(meaningsList().getByText(wholeText('מְכוֹנִית, “car (formal register)”'))).toBeTruthy();
    });

    test('has each word name the other once added, after the review says so', async () => {
      const requests = await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillOto();
      await screen.findByText(/Your deck also has/);
      await clickAdd();
      await claudeAnswered();
      expect(
        saveBar().getByText(
          wholeText('מְכוֹנִית will change too. Its Writing card will also say “not אוֹטוֹ”.'),
        ),
      ).toBeTruthy();
      expect(
        saveBar().getByText(
          wholeText(
            'You already have a word for “car”: מְכוֹנִית. If you only need to understand אוטו, leave out its Writing card.',
          ),
        ),
      ).toBeTruthy();
      await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests).map(({ body }) => body)).toMatchObject([
        {
          fields: { Meanings: CAR_ALSO_MECHONIT },
          otherNotes: [
            {
              noteId: mechonit.noteId,
              mod: mechonit.mod,
              meanings: alsoNaming('car (formal register)', 'אוֹטוֹ'),
            },
          ],
        },
      ]);
      // Claude checks only what the learner can change.
      expect(checkRequests().map(({ fields }) => fields.meanings)).toEqual(['car']);
    });

    test('says when another word’s card will stop naming this one', async () => {
      const kelev = kelevNote({ Meanings: CAR_ALSO_MECHONIT });
      const namesKelev = withMeanings(mechonit, alsoNaming('car', 'כֶּלֶב'));
      const requests = await renderConnectedEditor(
        { foundByMeaning: [namesKelev], notes: [kelev] },
        kelev,
        { kind: 'noKey' },
      );
      await screen.findByText(/Your deck also has/);
      await typeInto(screen.getByLabelText('English meaning'), 'dog');
      await outlastTypingPause();
      await pressCmdEnter();
      expect(
        saveBar().getByText(
          wholeText('מְכוֹנִית will change too. Its Writing card will no longer say “not כֶּלֶב”.'),
        ),
      ).toBeTruthy();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)[0]?.body).toMatchObject({
        otherNotes: [{ noteId: mechonit.noteId, meanings: 'car' }],
      });
    });

    test('says that it leaves alone a word edited in Anki', async () => {
      const edited = withMeanings(mechonit, '<b>car</b>');
      await renderConnectedEditor({ foundByMeaning: [edited] });
      await fillOto();
      await screen.findByText(/Your deck also has/);
      await clickAdd();
      expect(
        saveBar().getByText(
          wholeText(
            "מְכוֹנִית won't change, because someone edited its English in Anki. To update the word, open and save it here.",
          ),
        ),
      ).toBeTruthy();
      expect(saveBar().queryByText(/will change too/)).toBeNull();
    });

    // So a word added before the other one can catch up.
    test('offers to save a word that doesn’t name it yet', async () => {
      const kelev = kelevNote({ Meanings: 'car' });
      const requests = await renderConnectedEditor(
        { foundByMeaning: [mechonit], notes: [kelev] },
        kelev,
      );
      await screen.findByText(/Your deck also has/);
      await fireEvent.click(screen.getByRole('button', { name: 'Save without check' }));
      expect(saveBar().getByText('car (also מְכוֹנִית)')).toBeTruthy();
      await fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)[0]?.body).toMatchObject({
        fields: { Meanings: CAR_ALSO_MECHONIT },
      });
    });

    test('searches by the English alone, not again for a preposition', async () => {
      const requests = await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillInputs({ word: 'אוטו', wordPointed: 'אוֹטוֹ', gloss: 'car' });
      await choosePartOfSpeech('Verb');
      await screen.findByText(/Your deck also has/);

      await choosePreposition('car', 'אֶת');
      await outlastTypingPause();
      expect(ankiSearches(requests).filter((query) => query.includes('"Meanings:'))).toEqual([
        String.raw`"note:Hebrew" "Meanings:re:\bcar\b"`,
      ]);
    });

    test('leaves out the word’s own notes, even once it is spelled another way', async () => {
      const foundByMeaning = [noteInfo('אוטו')];
      const requests = await renderConnectedEditor({ foundByMeaning });
      await fillOto();
      expect(await addToDeck(requests)).toMatchObject({ fields: { Meanings: 'car' } });

      // The stub gives each note it adds this id.
      foundByMeaning.splice(0, 1, { ...noteInfo('אוטו'), noteId: 1 }, mechonit);
      await typeInto(wordInput(), 'רכב');
      expect(await meaningsList().findByText(wholeText(NOTICE))).toBeTruthy();
    });
  });

  describe('when the search for other words fails', () => {
    test('says so with the meanings', async () => {
      await renderConnectedEditor({ foundByMeaning: new Error('Oops.') });
      await fillOto();
      expect(
        await screen.findByText(/couldn't search your deck for other words with the same English/),
      ).toBeTruthy();
    });
  });
});
