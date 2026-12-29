// @vitest-environment jsdom

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { pickEntry as pickCandidate } from '@anki-hebrew/card/entry-pick.ts';
import { composeAdjectiveFields } from '@anki-hebrew/card/parts-of-speech/adjective.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { loadedNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  chooseNoun,
  choosePartOfSpeech,
  chosenPreposition,
  dictionarySection,
  fillInputs,
  fillVerb,
  input,
  pickEntry,
  renderConnectedEditor,
  renderEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { ankiSearches, lookedUpWords } from './testing/requests-made.ts';
import { foundInDictionary, stubAddon } from './testing/stub-addon.ts';

const kelevEntry = realEntry('כלב', 'noun');
const amarEntry = realEntry('אמר', 'verb');
const chikaEntry = realEntry('חיכה', 'verb');
const chadarEntry = realEntry('חדר', 'verb');
const shulchanEntry = realEntry('שולחן', 'noun');
const yisraeliEntry = realEntry('ישראלי', 'adjective');

describe('CardEditor', () => {
  test('fills a noun’s inputs from the entry picked, and shows its meanings', async () => {
    const requests = await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
    await typeInto(input('English meaning'), 'dog');
    await pickEntry(kelevEntry, 'כלבים');

    expect(input('Hebrew word, without niqqud').value).toBe('כלב');
    // Beside the meaning typed, each starts unchecked.
    for (const name of [/^dog \(the species/, '(derogatory) scoundrel, bitch']) {
      expect(screen.getByRole<HTMLInputElement>('checkbox', { name }).checked).toBe(false);
    }
    expect(await addToDeck(requests)).toEqual({
      allowDuplicate: false,
      cardTypesToSuspend: [],
      fields: {
        ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
        Word: 'כלב',
        'Word pointed': 'כֶּלֶב',
        Meanings: 'dog',
        Answer: 'כלב טוב',
        'Answer pointed': 'כֶּלֶב טוֹב',
        'Part of speech': 'noun',
        Gender: 'm',
        Forms: 'feminine: כַּלְבָּה<br>masculine plural: כְּלָבִים<br>feminine plural: כְּלָבוֹת',
      },
    });
  });

  describe('while editing a note', () => {
    test('offers to fill in the blanks, without offering a new note', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) }, loadedNote('כלב'));
      expect(
        await screen.findByText('Fill blanks from Wiktionary (1 entry)', { selector: 'summary' }),
      ).toBeTruthy();
      expect(screen.queryByText(/Pick one to start from Wiktionary/)).toBeNull();
    });

    describe('without a part of speech yet', () => {
      test('shows the entries', async () => {
        await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) }, loadedNote('כלב'));
        const summary = await screen.findByText(/Fill blanks from Wiktionary/);
        expect(summary.closest('details')?.open).toBe(true);
      });
    });

    describe('with a part of speech', () => {
      test('collapses the entries, leaving the Wiktionary link out', async () => {
        const note = loadedNote('כלב');
        await renderConnectedEditor(
          { lookup: foundInDictionary(kelevEntry) },
          { ...note, fields: { ...note.fields, 'Part of speech': 'noun' } },
        );
        const summary = await screen.findByText(/Fill blanks from Wiktionary/);
        const details = summary.closest('details');
        expect(details?.open).toBe(false);
        const link = dictionarySection().getByRole('link', { name: /Wiktionary/ });
        expect(details?.contains(link)).toBe(false);
      });
    });

    test("keeps the note's values, offering the entry's beside them", async () => {
      const note = loadedNote('כלב');
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry) },
        { ...note, fields: { ...note.fields, 'Word pointed': '(ms) כֶּלֶב' } },
      );
      await fireEvent.click(await dictionarySection().findByRole('button', { name: /כֶּלֶב/ }));

      expect(screen.getByText('Filled in the blanks from Wiktionary:')).toBeTruthy();
      expect(input('Hebrew word, with niqqud').value).toBe('(ms) כֶּלֶב');
      expect(screen.getByRole('radio', { name: 'Noun', checked: true })).toBeTruthy();
      const offered = screen.getByRole('group', { name: 'Choices for Hebrew word, with niqqud' });
      await fireEvent.click(within(offered).getByRole('button', { name: 'כֶּלֶב' }));
      expect(input('Hebrew word, with niqqud').value).toBe('כֶּלֶב');
    });

    test("offers the entry's infinitive under the word of a verb filed under its past", async () => {
      const note = loadedNote('ללכת');
      await renderConnectedEditor(
        { lookup: foundInDictionary(realEntry('הלך', 'verb')) },
        { ...note, fields: { ...note.fields, Word: 'הלך', 'Word pointed': 'הָלַךְ' } },
      );
      await fireEvent.click(await screen.findByText(/Fill blanks from Wiktionary/));
      await fireEvent.click(await dictionarySection().findByRole('button', { name: /הָלַךְ/ }));
      expect(input('Infinitive, without niqqud').value).toBe('הלך');

      const word = screen.getByRole('region', { name: 'Word' });
      const offered = within(word).getByRole('group', {
        name: 'Choices for Infinitive, without niqqud',
      });
      expect(within(offered).queryByText(/Choose one/)).toBeNull();
      await fireEvent.click(within(offered).getByRole('button', { name: 'לָלֶכֶת' }));
      expect(input('Infinitive, without niqqud').value).toBe('ללכת');
      expect(input('Infinitive, with niqqud').value).toBe('לָלֶכֶת');
    });

    test("keeps the note's part of speech, offering the entry's", async () => {
      const note = loadedNote('כלב');
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry) },
        { ...note, fields: { ...note.fields, 'Part of speech': 'adjective' } },
      );
      await fireEvent.click(await screen.findByText(/Fill blanks from Wiktionary/));
      await fireEvent.click(await dictionarySection().findByRole('button', { name: /כֶּלֶב/ }));

      expect(screen.getByRole('radio', { name: 'Adjective', checked: true })).toBeTruthy();
      const offered = screen.getByRole('group', { name: 'Choices for Part of speech' });
      await fireEvent.click(within(offered).getByRole('button', { name: 'Noun' }));
      expect(screen.getByRole('radio', { name: 'Noun', checked: true })).toBeTruthy();
    });

    test("offers a noun's forms only once an adjective is changed to a noun", async () => {
      const note = loadedNote('כלב');
      const { forms = '' } = composeAdjectiveFields('גדול', {
        feminine: 'גְּדוֹלָה',
        masculinePlural: 'גְּדוֹלִים',
        femininePlural: 'גְּדוֹלוֹת',
      });
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry) },
        { ...note, fields: { ...note.fields, 'Part of speech': 'adjective', Forms: forms } },
      );
      await fireEvent.click(await screen.findByText(/Fill blanks from Wiktionary/));
      await fireEvent.click(await dictionarySection().findByRole('button', { name: /כֶּלֶב/ }));

      const feminineChoices = { name: 'Choices for Feminine singular, with niqqud' };
      expect(input('Feminine singular, with niqqud').value).toBe('גְּדוֹלָה');
      expect(screen.queryByRole('group', feminineChoices)).toBeNull();

      await choosePartOfSpeech('Noun');
      const offered = screen.getByRole('group', feminineChoices);
      await fireEvent.click(within(offered).getByRole('button', { name: 'כַּלְבָּה' }));
      expect(input('Feminine singular, with niqqud').value).toBe('כַּלְבָּה');
    });
  });

  describe('once the word is added', () => {
    test('a pick keeps what the learner typed', async () => {
      const requests = await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
      await chooseNoun('Both');
      await addToDeck(requests);

      await fireEvent.click(await dictionarySection().findByRole('button', { name: /כֶּלֶב/ }));
      expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Both' }).checked).toBe(true);
      expect(input('Plural, with niqqud').value).toBe('כְּלָבִים');
      expect(dictionarySection().getByText('Filled in the blanks from Wiktionary:')).toBeTruthy();
    });

    test('an earlier pick still says that it filled in everything', async () => {
      const requests = await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await typeInto(input('English meaning'), 'dog');
      await pickEntry(kelevEntry);
      await addToDeck(requests);
      expect(dictionarySection().getByText('Filled in from Wiktionary:')).toBeTruthy();
    });
  });

  describe('once another word is typed over the one it filled', () => {
    test('looks that word up, and clears what the entry filled', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await pickEntry(kelevEntry, 'כלבים');
      expect(lookedUpWords()).toEqual(['כלבים']);

      await typeInto(input('Hebrew word, without niqqud'), 'חתול');
      expect(
        await screen.findByText(
          wholeText('Which חתול do you mean? Pick one to start from Wiktionary.'),
        ),
      ).toBeTruthy();
      expect(lookedUpWords()).toEqual(['כלבים', 'חתול']);
      expect(input('Hebrew word, without niqqud').value).toBe('חתול');
      expect(input('Hebrew word, with niqqud').value).toBe('');
      expect(screen.queryByRole('radio', { name: 'Noun', checked: true })).toBeNull();
    });
  });

  describe('once another spelling of the word it filled is typed', () => {
    test('keeps the entry and what it filled', async () => {
      await renderConnectedEditor({
        lookup: foundInDictionary(shulchanEntry),
      });
      await pickEntry(shulchanEntry, 'שולחנות');
      await typeInto(input('Hebrew word, without niqqud'), 'שלחן');

      expect(screen.getByText('Filled in from Wiktionary:')).toBeTruthy();
      expect(input('Hebrew word, with niqqud').value).toBe('שֻׁלְחָן');
      expect(lookedUpWords()).toEqual(['שולחנות']);
    });
  });

  describe('for a word restored with its entry picked', () => {
    test('still shows the entry, which can be undone', async () => {
      stubAddon({ lookup: foundInDictionary(kelevEntry) });
      const draft = emptyCardDraft();
      const { inputs, picked } = pickCandidate({ ...draft.inputs, word: 'כלבים' }, kelevEntry, {
        onlyBlanks: false,
      });
      renderEditor({ restoredWord: { draft: { ...draft, inputs }, picked } });
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(input('Hebrew word, without niqqud').value).toBe('כלבים');
    });
  });

  describe('after choosing another', () => {
    test('offers the entries for the word as typed, and clears what the entry filled', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await pickEntry(kelevEntry, 'כלבים');
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));

      expect(input('Hebrew word, without niqqud').value).toBe('כלבים');
      expect(input('Hebrew word, with niqqud').value).toBe('');
      expect(
        await screen.findByText(
          wholeText('Which כלבים do you mean? Pick one to start from Wiktionary.'),
        ),
      ).toBeTruthy();
      expect(dictionarySection().getByRole('button', { name: /כֶּלֶב/ })).toBeTruthy();
    });
  });

  test('fills a verb’s infinitive, forms, binyan and root, and only suggests its preposition', async () => {
    const requests = await renderConnectedEditor({ lookup: foundInDictionary(chikaEntry) });
    await pickEntry(chikaEntry);

    expect(input('Infinitive, without niqqud').value).toBe('לחכות');
    expect(input('Infinitive, with niqqud').value).toBe('לְחַכּוֹת');
    expect(input('Past for “he”, with niqqud').value).toBe('חִכָּה');
    expect(input('Present for “he”, with niqqud').value).toBe('מְחַכֶּה');
    expect(input('Future for “he”, with niqqud').value).toBe('יְחַכֶּה');
    expect((screen.getByRole('combobox', { name: 'Binyan' }) as HTMLSelectElement).value).toBe(
      "pi'el",
    );
    expect(input('Root, like דבר or ד.ב.ר').value).toBe('ח־כ־ה');
    expect(screen.getByText(/Wiktionary lists/).textContent).toContain('לְ־');
    await typeInto(input('English meaning'), 'to wait');
    expect(chosenPreposition('to wait')).toBeUndefined();
    const suggested = screen.getByRole('group', { name: 'Wiktionary suggests' });
    expect(
      within(suggested)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['לְ־']);
    expect(screen.queryByText(/Still needed/)).toBeNull();
    // The deck check searches the lemma too, which old notes for verbs hold, and the root.
    await vi.waitFor(() =>
      expect(ankiSearches(requests)).toEqual(
        expect.arrayContaining([
          '"note:Hebrew" ("Word:*לחכות*" OR "Word:*חיכה*")',
          '"note:Hebrew" "Root:ח־כ־ה"',
        ]),
      ),
    );
  });

  describe('for a verb with two infinitives', () => {
    function infinitiveChoices() {
      const word = screen.getByRole('region', { name: 'Word' });
      return within(word).getByRole('group', { name: 'Choices for Infinitive, without niqqud' });
    }

    function infinitive(pointed: string) {
      return within(infinitiveChoices()).getByRole('button', { name: pointed });
    }

    test('empties the word, offering both under it, and says why', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(amarEntry) });
      await pickEntry(amarEntry);
      expect(input('Infinitive, without niqqud').value).toBe('');
      expect(input('Infinitive, with niqqud').value).toBe('');
      expect(
        within(infinitiveChoices()).getByText(
          wholeText('Wiktionary has two infinitives for אָמַר. Choose one:'),
        ),
      ).toBeTruthy();
      expect(infinitive('לוֹמַר').getAttribute('aria-pressed')).toBe('false');
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).queryByRole('group', { name: /^Choices for/ })).toBeNull();
    });

    test('fills both spellings from the one chosen, and from another chosen after', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(amarEntry) });
      await pickEntry(amarEntry);
      await fireEvent.click(infinitive('לוֹמַר'));
      expect(input('Infinitive, without niqqud').value).toBe('לומר');
      expect(input('Infinitive, with niqqud').value).toBe('לוֹמַר');
      expect(infinitive('לוֹמַר').getAttribute('aria-pressed')).toBe('true');
      expect(within(infinitiveChoices()).queryByText(/Choose one/)).toBeNull();

      await fireEvent.click(infinitive('לֵאמֹר'));
      expect(input('Infinitive, without niqqud').value).toBe('לאמור');
      expect(input('Infinitive, with niqqud').value).toBe('לֵאמֹר');
    });

    test('leaves the unpointed spelling blank for one Wiktionary gives only pointed', async () => {
      const infinitives = [...amarEntry.verb.infinitives.slice(0, 1), { pointed: 'לֵאמֹר' }];
      await renderConnectedEditor({
        lookup: foundInDictionary({ ...amarEntry, verb: { ...amarEntry.verb, infinitives } }),
      });
      await pickEntry(amarEntry);
      await fireEvent.click(infinitive('לֵאמֹר'));
      expect(input('Infinitive, without niqqud').value).toBe('');
      expect(input('Infinitive, with niqqud').value).toBe('לֵאמֹר');
      expect(within(infinitiveChoices()).queryByText(/Choose one/)).toBeNull();
    });
  });

  describe('for a verb with two futures', () => {
    test('offers both, and choosing one fills the future', async () => {
      await renderConnectedEditor({
        lookup: foundInDictionary(chadarEntry),
      });
      await pickEntry(chadarEntry);
      expect(input('Future for “he”, with niqqud').value).toBe('');

      await fireEvent.click(screen.getByRole('button', { name: 'יַחְדֹּר' }));
      expect(input('Future for “he”, with niqqud').value).toBe('יַחְדֹּר');
    });
  });

  describe('for a verb, after choosing another', () => {
    test('clears the forms it filled', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(chikaEntry) });
      await pickEntry(chikaEntry);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      await choosePartOfSpeech('Verb');

      expect(input('Past for “he”, with niqqud').value).toBe('');
      expect(input('Present for “he”, with niqqud').value).toBe('');
      expect(input('Future for “he”, with niqqud').value).toBe('');
    });
  });

  describe('for a noun with a root', () => {
    test('fills the root, and undoes it with the rest', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(shulchanEntry) });
      await pickEntry(shulchanEntry, 'שולחנות');
      expect(input('Root, like דבר or ד.ב.ר').value).toBe('ש־ל־ח');

      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      await choosePartOfSpeech('Noun');
      expect(input('Root, like דבר or ד.ב.ר').value).toBe('');
    });
  });

  describe('for an adjective with two masculine plurals', () => {
    test('fills its forms, and choosing one fills that form', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(yisraeliEntry) });
      await pickEntry(yisraeliEntry, 'ישראלית');
      expect(screen.getByRole('radio', { name: 'Adjective', checked: true })).toBeTruthy();
      expect(input('Feminine singular, with niqqud').value).toBe('יִשְׂרְאֵלִית');
      expect(input('Feminine plural, with niqqud').value).toBe('יִשְׂרְאֵלִיּוֹת');
      expect(input('Masculine plural, with niqqud').value).toBe('');

      await fireEvent.click(screen.getByRole('button', { name: 'יִשְׂרְאֵלִים' }));
      expect(input('Masculine plural, with niqqud').value).toBe('יִשְׂרְאֵלִים');
    });
  });

  describe('for a word found only spelled differently', () => {
    test('names the word as typed, and offers the entries', async () => {
      await renderConnectedEditor({
        lookup: { ...foundInDictionary(kelevEntry), match: 'possible' },
      });
      await typeInto(input('Hebrew word, without niqqud'), 'כלבב');
      expect(
        await screen.findByText(
          wholeText('Wiktionary has no entry spelled כלבב. Did you mean one of these?'),
        ),
      ).toBeTruthy();
      expect(dictionarySection().getByRole('button', { name: /כֶּלֶב/ })).toBeTruthy();
    });
  });

  describe('for a word in English letters', () => {
    test('asks for Hebrew letters, and looks nothing up', async () => {
      const requests = await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'kelev');
      expect(
        await screen.findByText(wholeText('Type the word in Hebrew letters, like כלב.')),
      ).toBeTruthy();
      await outlastTypingPause();
      expect(lookedUpWords()).toEqual([]);
      expect(ankiSearches(requests)).toEqual([]);
    });
  });

  describe('for a word that mixes Hebrew and English letters', () => {
    test('looks it up', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'זזזז TV');
      await screen.findByText(/Wiktionary has no entry for/);
      expect(screen.queryByText(/Type the word in Hebrew letters/)).toBeNull();
      expect(lookedUpWords()).toEqual(['זזזז TV']);
    });
  });

  describe('for a word not in it', () => {
    test('says so, and marks the Wiktionary link', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'זזזז');
      expect(
        await screen.findByText(
          wholeText(
            'Wiktionary has no entry for זזזז. Choose a part of speech below and fill in the ' +
              'rest yourself.',
          ),
        ),
      ).toBeTruthy();
      expect(dictionarySection().getByRole('link', { name: /Wiktionary/ }).textContent).toContain(
        'no entry',
      );
    });
  });

  describe('once an entry is picked', () => {
    test('points the Wiktionary link at its page', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry) });
      await pickEntry(kelevEntry, 'כלבים');
      expect(
        dictionarySection().getByRole('link', { name: 'Wiktionary' }).getAttribute('href'),
      ).toBe(`https://en.wiktionary.org/wiki/${encodeURIComponent('כלב')}#Hebrew`);
    });
  });

  describe('for an infinitive, which Wiktionary has no page for', () => {
    test('points the Wiktionary link at the past typed', async () => {
      await renderConnectedEditor({
        lookup: { ...foundInDictionary(chikaEntry, kelevEntry), titleHasEntry: false },
      });
      await typeInto(input('Hebrew word, without niqqud'), 'לחכות');
      await dictionarySection().findByRole('button', { name: /חִכָּה/ });
      await fillVerb("pi'el", '', 'חיכה');
      expect(
        dictionarySection().getByRole('link', { name: 'Wiktionary' }).getAttribute('href'),
      ).toBe(`https://en.wiktionary.org/wiki/${encodeURIComponent('חיכה')}#Hebrew`);
    });

    test('points the Wiktionary link at its sole lemma’s page', async () => {
      await renderConnectedEditor({
        lookup: { ...foundInDictionary(chikaEntry), titleHasEntry: false },
      });
      await typeInto(input('Hebrew word, without niqqud'), 'לחכות');
      await dictionarySection().findByRole('button', { name: /חִכָּה/ });
      expect(
        dictionarySection().getByRole('link', { name: 'Wiktionary' }).getAttribute('href'),
      ).toBe(`https://en.wiktionary.org/wiki/${encodeURIComponent('חיכה')}#Hebrew`);
    });
  });

  describe('without an index', () => {
    test('says so, and that the learner can go on without it', async () => {
      await renderConnectedEditor({ lookup: new AddonError({ details: 'No index.' }, 503) });
      await typeInto(input('Hebrew word, without niqqud'), 'כלב');
      expect((await screen.findByRole('alert')).textContent).toBe(
        `The card helper couldn't look this word up in Wiktionary. You can still fill in the word yourself. ${APP_BUG_MESSAGE}`,
      );
      expect(screen.getByRole('button', { name: 'Copy details' })).toBeTruthy();
    });
  });
});
