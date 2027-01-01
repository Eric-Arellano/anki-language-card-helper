// @vitest-environment jsdom
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { loadedNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  choosePartOfSpeech,
  descriptions,
  dictionarySection,
  editGrammar,
  input,
  renderConnectedEditor,
  saveBar,
  typeInto,
  wholeText,
  wordInput,
} from './testing/editor-page.ts';
import { ankiSearches, homographSearches, lookedUpWords } from './testing/requests-made.ts';
import { foundInDictionary } from './testing/stub-addon.ts';

const kelevEntry = realEntry('כלב', 'noun');
const doktorEntry = realEntry('דוקטור', 'noun');
const rofeEntry = realEntry('רופא', 'noun');

const WHICH_DOG = 'Which word for “dog” do you mean? Pick one to start from Wiktionary.';

function deckCheck() {
  return within(screen.getByRole('region', { name: 'Already in the deck' }));
}

async function pick(name: RegExp) {
  await fireEvent.click(await dictionarySection().findByRole('button', { name }));
}

describe('CardEditor', () => {
  describe('for a word typed in English', () => {
    test('says that the box takes either language, and turns it to the one typed', async () => {
      await renderConnectedEditor();
      const word = input('Word, in Hebrew or English');
      expect([word.dir, word.lang]).toEqual(['rtl', 'he']);
      await typeInto(word, 'dog');
      expect([word.dir, word.lang]).toEqual(['ltr', 'en']);
      await typeInto(word, 'כלב');
      expect([word.dir, word.lang]).toEqual(['rtl', 'he']);
      // So that this lookup isn't counted as the next test's.
      await screen.findByText(/Wiktionary has no entry for/);
    });

    test('adds the word picked as if it had been typed in Hebrew', async () => {
      const requests = await renderConnectedEditor({ englishLookup: [kelevEntry] });
      await typeInto(wordInput(), 'dog');
      expect(await screen.findByText(WHICH_DOG)).toBeTruthy();
      await pick(/כֶּלֶב/);

      expect(input('Hebrew word, without niqqud').value).toBe('כלב');
      await editGrammar();
      expect(input('Hebrew word, with niqqud').value).toBe('כֶּלֶב');
      const added = await addToDeck(requests);
      expect(added).toMatchObject({ fields: { Word: 'כלב', 'Word pointed': 'כֶּלֶב' } });
      expect(lookedUpWords()).toEqual([]);
    });

    test('shows the definition that fits, rather than the first', async () => {
      await renderConnectedEditor({ englishLookup: [kelevEntry] });
      await typeInto(wordInput(), 'scoundrel');
      expect(
        await dictionarySection().findByRole('button', { name: /scoundrel, bitch/ }),
      ).toBeTruthy();
      expect(dictionarySection().queryByText(/the species/)).toBeNull();
    });

    test('shows the exact matches first', async () => {
      await renderConnectedEditor({ englishLookup: [rofeEntry, doktorEntry] });
      await typeInto(wordInput(), 'doctor');
      expect(await screen.findByText('Less exact matches')).toBeTruthy();
      expect(
        dictionarySection()
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual([
        expect.stringContaining('(colloquial) doctor'),
        expect.stringContaining('medical doctor, physician'),
      ]);
    });

    test('undoing the pick brings the English back, with its words', async () => {
      await renderConnectedEditor({ englishLookup: [kelevEntry] });
      await typeInto(wordInput(), 'dog');
      await pick(/כֶּלֶב/);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(wordInput().value).toBe('dog');
      expect(await screen.findByText(WHICH_DOG)).toBeTruthy();
    });

    test('looks up the Hebrew typed over it', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await typeInto(wordInput(), 'dog');
      await typeInto(wordInput(), 'כלב');
      expect(
        await screen.findByText(
          wholeText('Which כלב do you mean? Pick one to start from Wiktionary.'),
        ),
      ).toBeTruthy();
      expect(lookedUpWords()).toEqual(['כלב']);
    });

    test('still needs the Hebrew word, and never uses the English as one', async () => {
      await renderConnectedEditor();
      await typeInto(wordInput(), 'dog');
      // Before the pointed word, which the headline would show instead.
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New word');
      await typeInto(input('English meaning'), 'dog');
      await choosePartOfSpeech('Other');
      await typeInto(input('Hebrew word, with niqqud'), 'כֶּלֶב');

      expect(
        saveBar().getByText(wholeText('Still needed: Hebrew word without niqqud')),
      ).toBeTruthy();
      expect(screen.queryByText(/doesn't have the same letters/)).toBeNull();
      expect(screen.queryByRole('link', { name: /Forvo/ })).toBeNull();
      await outlastTypingPause();
      expect(homographSearches()).toEqual([]);
    });

    test('asks for the Hebrew word before Claude can improve the meanings', async () => {
      await renderConnectedEditor();
      await typeInto(wordInput(), 'keep');
      await choosePartOfSpeech('Verb');
      await typeInto(input('English meaning'), 'to keep');
      const improve = screen.getByRole('button', { name: 'Improve with Claude' });
      expect(descriptions(improve)).toContain('Type the word first.');
    });
  });

  describe('for a note without a part of speech', () => {
    test('asks for the word in Hebrew only', async () => {
      await renderConnectedEditor({}, loadedNote('כלב'));
      expect(input('Hebrew word, without niqqud').value).toBe('כלב');
    });
  });

  describe('for English that Wiktionary lacks', () => {
    test('says what to try instead', async () => {
      await renderConnectedEditor();
      await typeInto(wordInput(), 'skateboard');
      expect(
        await screen.findByText(
          'Wiktionary has no Hebrew word for “skateboard”. Try another English word, or type the ' +
            'word in Hebrew.',
        ),
      ).toBeTruthy();
    });
  });

  describe('for English whose lookup fails', () => {
    test('says how to go on without it', async () => {
      await renderConnectedEditor({ englishLookup: new AddonError({ details: 'No index.' }, 503) });
      await typeInto(wordInput(), 'dog');
      expect((await screen.findByRole('alert')).textContent).toBe(
        "The card helper couldn't look this word up in Wiktionary. You can still type the word in " +
          `Hebrew, and fill in the rest yourself. ${APP_BUG_MESSAGE}`,
      );
      expect(dictionarySection().queryByRole('link', { name: /Wiktionary/ })).toBeNull();
    });
  });

  describe('when the deck has a word for the English', () => {
    test('offers to edit that word', async () => {
      const requests = await renderConnectedEditor({ foundByMeaning: [noteInfo('אמא')] });
      await typeInto(wordInput(), 'mom');
      expect(
        await deckCheck().findByText('Already in your deck for “mom”: edit it instead?'),
      ).toBeTruthy();
      expect(deckCheck().getByRole('button', { name: /אִמָּא/ })).toBeTruthy();
      expect(ankiSearches(requests)).toEqual([expect.stringContaining('mother')]);
    });
  });

  describe('when the deck has no word for the English', () => {
    test('says nothing, since the deck may hold it under another meaning', async () => {
      const requests = await renderConnectedEditor();
      await typeInto(wordInput(), 'dog');
      await outlastTypingPause();
      await waitFor(() => expect(ankiSearches(requests)).toHaveLength(1));
      expect(screen.queryByText('Not in the deck yet.')).toBeNull();
    });
  });
});
