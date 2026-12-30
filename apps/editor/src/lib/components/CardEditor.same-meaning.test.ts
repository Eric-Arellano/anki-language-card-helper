// @vitest-environment jsdom
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { fireEvent, screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  choosePartOfSpeech,
  choosePreposition,
  fillInputs,
  meaningsList,
  renderConnectedEditor,
  saveBar,
  typeInto,
  wholeText,
  wordInput,
} from './testing/editor-page.ts';
import { ankiSearches, checkRequests, saveRequests } from './testing/requests-made.ts';

const mechonit = noteInfo('מכונית');
const CAR_ALSO_MECHONIT =
  'car<span class="other-words"><span class="plain"> (also </span>' +
  '<bdi lang="he">מְכוֹנִית</bdi><span class="plain">)</span></span>';

const NOTICE =
  'Your deck also has מְכוֹנִית for “car”, so the Writing card will say “not מְכוֹנִית”. ' +
  'To learn the difference instead, add it to the meaning in brackets, like “boat (small)”.';

async function fillOto() {
  await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
  await choosePartOfSpeech('Other');
}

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

    test('names it on a word added before the search answers, but not to Claude', async () => {
      const requests = await renderConnectedEditor({ foundByMeaning: [mechonit] });
      await fillOto();
      expect(await addToDeck(requests)).toMatchObject({ fields: { Meanings: CAR_ALSO_MECHONIT } });
      expect(checkRequests().map(({ fields }) => fields.meanings)).toEqual(['car']);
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
      await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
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
