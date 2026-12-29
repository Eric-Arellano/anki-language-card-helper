// @vitest-environment jsdom

import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import {
  addToDeck,
  addVariant,
  chooseNoun,
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  fillInputs,
  fillVerb,
  input,
  noteField,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';

const OFFERS_VARIANT = '+ Add a card for a tricky form';

describe('CardEditor', () => {
  describe('a noun', () => {
    test('sends its answer, gender and forms', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
      await chooseNoun('Masculine');
      await typeInto(input('Masculine plural, with niqqud'), 'כְּלָבִים');
      await typeInto(input('Feminine singular, with niqqud'), 'כַּלְבָּה');
      await typeInto(input('Feminine plural, with niqqud'), 'כְּלָבוֹת');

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

    test('requires none of its forms with niqqud, nor its root', async () => {
      await renderConnectedEditor();
      await chooseNoun('Masculine');
      expect(
        [
          'Hebrew word, with niqqud',
          'Masculine plural, with niqqud',
          'Feminine singular, with niqqud',
          'Feminine plural, with niqqud',
          'Root, like דבר or ד.ב.ר',
        ].map((label) => input(label).required),
      ).toEqual([false, false, false, false, false]);
    });

    test('sends its root', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'כתובת', pointed: 'כְּתֹבֶת', gloss: 'address' });
      await chooseNoun('Feminine');
      await typeInto(input('Root, like דבר or ד.ב.ר'), 'כתב');

      expect(await addToDeck(requests)).toMatchObject({ fields: { Root: 'כ־ת־ב' } });
    });

    describe('of feminine gender', () => {
      test('asks only for its plural, and sends no counterpart typed under masculine', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'שנה', pointed: 'שָׁנָה', gloss: 'year' });
        await chooseNoun('Masculine');
        await typeInto(input('Feminine singular, with niqqud'), 'שָׁנָה');
        await chooseNoun('Feminine');
        expect(screen.queryByLabelText('Feminine singular, with niqqud')).toBeNull();
        await typeInto(input('Plural, with niqqud'), 'שָׁנִים');

        expect(await addToDeck(requests)).toEqual({
          allowDuplicate: false,
          cardTypesToSuspend: [],
          fields: {
            ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
            Word: 'שנה',
            'Word pointed': 'שָׁנָה',
            Meanings: 'year',
            Answer: 'שנה טובה',
            'Answer pointed': 'שָׁנָה טוֹבָה',
            'Part of speech': 'noun',
            Gender: 'f',
            Forms: 'plural: שָׁנִים',
          },
        });
      });
    });

    describe('that is only plural', () => {
      test('asks for no forms, and answers in the plural', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'מים', pointed: 'מַיִם', gloss: 'water' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'מַיִם');
        await fireEvent.click(screen.getByRole('checkbox', { name: /Only plural/ }));
        expect(screen.queryByLabelText(/plural, with niqqud/i)).toBeNull();

        expect(await addToDeck(requests)).toEqual({
          allowDuplicate: false,
          cardTypesToSuspend: [],
          fields: {
            ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
            Word: 'מים',
            'Word pointed': 'מַיִם',
            Meanings: 'water',
            Answer: 'מים טובים',
            'Answer pointed': 'מַיִם טוֹבִים',
            'Part of speech': 'noun',
            Gender: 'm',
          },
        });
      });
    });

    describe('while its gender is unchosen', () => {
      test('asks for no forms and says the gender is needed', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
        await choosePartOfSpeech('Noun');
        expect(screen.queryByLabelText(/plural, with niqqud/i)).toBeNull();
        expect(screen.getByText(wholeText('Still needed: gender'))).toBeTruthy();
      });
    });

    describe('after switching away and back', () => {
      test('keeps its inputs', async () => {
        await renderConnectedEditor();
        await chooseNoun('Feminine');
        await typeInto(input('Plural, with niqqud'), 'שָׁנִים');
        await choosePartOfSpeech('Other');
        await choosePartOfSpeech('Noun');
        expect((input('Plural, with niqqud') as HTMLInputElement).value).toBe('שָׁנִים');
        expect((screen.getByRole('radio', { name: 'Feminine' }) as HTMLInputElement).checked).toBe(
          true,
        );
      });
    });
  });

  describe('a verb', () => {
    test('sends its infinitive and past as its answer, its meaning’s preposition, and its binyan, root and forms', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'לדבר', pointed: 'לְדַבֵּר', gloss: 'to speak' });
      await fillVerb("pi'el", 'ד.ב.ר', 'דיבר');
      await choosePreposition('to speak', 'עִם');
      expect(input('Infinitive, with niqqud').required).toBe(false);
      await typeInto(input('Past for “he”, with niqqud'), 'דִּבֵּר');
      expect(input('Infinitive, with niqqud').required).toBe(true);
      await typeInto(input('Present for “he”, with niqqud'), 'מְדַבֵּר');
      await typeInto(input('Future for “he”, with niqqud'), 'יְדַבֵּר');
      expect(screen.getByText(/Saved as/).textContent?.trim()).toBe('Saved as ד־ב־ר.');

      expect(await addToDeck(requests)).toEqual({
        allowDuplicate: false,
        cardTypesToSuspend: [],
        fields: {
          ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
          Word: 'לדבר',
          'Word pointed': 'לְדַבֵּר',
          Meanings: 'to speak <span class="prep"><bdi lang="he">עִם</bdi></span>',
          Answer: 'לדבר דיבר',
          'Answer pointed': 'לְדַבֵּר דִּבֵּר',
          'Part of speech': 'verb',
          Binyan: "pi'el",
          Root: 'ד־ב־ר',
          Forms: 'present: מְדַבֵּר<br>future: יְדַבֵּר',
        },
      });
    });

    test('sends each meaning with its own preposition, None, or neither while “Not sure”', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'לדבר', pointed: 'לְדַבֵּר', gloss: 'to talk with' });
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'to talk about');
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 3'), 'to speak');
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 4'), 'to say');
      await fillVerb("pi'el", '', 'דיבר');
      for (const [meaning, preposition] of [
        ['to talk with', 'עִם'],
        ['to talk about', 'עַל'],
        ['to speak', 'None'],
      ] as const) {
        await choosePreposition(meaning, preposition);
      }

      expect(await addToDeck(requests)).toMatchObject({
        fields: {
          Meanings:
            '1. to talk with <span class="prep"><bdi lang="he">עִם</bdi></span>' +
            '<br>2. to talk about <span class="prep"><bdi lang="he">עַל</bdi></span>' +
            '<br>3. to speak<span class="no-prep"></span>' +
            '<br>4. to say',
          Answer: 'לדבר דיבר',
        },
      });
    });

    test('keeps each preposition with its meaning as the meanings are reordered', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'לדבר', pointed: 'לְדַבֵּר', gloss: 'to talk with' });
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'to speak');
      await fillVerb("pi'el", '', 'דיבר');
      for (const [meaning, preposition] of [
        ['to talk with', 'עִם'],
        ['to speak', 'None'],
      ] as const) {
        await choosePreposition(meaning, preposition);
      }
      await fireEvent.click(screen.getByRole('button', { name: 'Move English meaning 2 up' }));
      expect(
        screen
          .getAllByRole('combobox', { name: /^Preposition for / })
          .map((select) => select.getAttribute('aria-label')),
      ).toEqual(['Preposition for to speak', 'Preposition for to talk with']);
      expect([chosenPreposition('to speak'), chosenPreposition('to talk with')]).toEqual([
        'None',
        'עִם',
      ]);

      expect(await addToDeck(requests)).toMatchObject({
        fields: {
          Meanings:
            '1. to speak<span class="no-prep"></span>' +
            '<br>2. to talk with <span class="prep"><bdi lang="he">עִם</bdi></span>',
        },
      });
    });

    test('starts with nothing chosen, and needs its past and binyan', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'לראות', pointed: 'לִרְאוֹת', gloss: 'to see' });
      await choosePartOfSpeech('Verb');
      expect(chosenPreposition('to see')).toBeUndefined();
      expect(
        screen.getByText(wholeText('Still needed: past for “he” without niqqud, binyan')),
      ).toBeTruthy();
    });

    describe('with a past that doesn’t spell the pointed past', () => {
      test('warns, and still sends it', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'להגיד', pointed: 'לְהַגִּיד', gloss: 'to say' });
        await fillVerb("hif'il", '', 'אמר');
        await choosePreposition('to say', 'אֶת');
        await typeInto(input('Past for “he”, with niqqud'), 'הִגִּיד');
        expect(screen.getByText(/doesn't have the same letters/).textContent).toBe(
          "The past without niqqud doesn't have the same letters as הִגִּיד.",
        );

        expect(await addToDeck(requests)).toMatchObject({
          fields: { Answer: 'להגיד אמר' },
        });
      });
    });

    describe("in pu'al, which has no infinitive", () => {
      test('asks for the past in place of the infinitive, and answers with it alone', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'דובר', pointed: 'דֻּבַּר', gloss: 'to be spoken' });
        await fillVerb("pu'al", '');
        await choosePreposition('to be spoken', 'None');
        expect(input('Past for “he”, with niqqud').value).toBe('דֻּבַּר');
        expect(input('Past for “he”, without niqqud').value).toBe('דובר');
        expect(screen.queryByLabelText('Infinitive, with niqqud')).toBeNull();

        expect(await addToDeck(requests)).toMatchObject({
          fields: { Word: 'דובר', Answer: 'דובר', 'Answer pointed': 'דֻּבַּר' },
        });
      });
    });

    describe('with a blank root', () => {
      test('sends it blank', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'לדבר', pointed: 'לְדַבֵּר', gloss: 'to speak' });
        await fillVerb("pi'el", '', 'דיבר');
        await choosePreposition('to speak', 'עִם');

        expect(await addToDeck(requests)).toMatchObject({ fields: { Root: '' } });
      });
    });

    describe('with a root that is not only letters', () => {
      test('says what to type, and still needs the root', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'לדבר', pointed: 'לְדַבֵּר', gloss: 'to speak' });
        await fillVerb("pi'el", 'דִּבֵּר', 'דיבר');
        await choosePreposition('to speak', 'אֶת');
        expect(screen.getByText(/Type only the root's Hebrew letters/)).toBeTruthy();
        expect(screen.getByText(wholeText('Still needed: root'))).toBeTruthy();
      });
    });
  });

  describe('an adjective', () => {
    test('sends its word and composed forms, and requires none of them', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'גדול', pointed: 'גָּדוֹל', gloss: 'big' });
      await choosePartOfSpeech('Adjective');
      expect(screen.queryByLabelText('Other forms')).toBeNull();
      expect(
        [
          'Feminine singular, with niqqud',
          'Masculine plural, with niqqud',
          'Feminine plural, with niqqud',
        ].map((label) => input(label).required),
      ).toEqual([false, false, false]);
      await typeInto(input('Feminine singular, with niqqud'), 'גְּדוֹלָה');
      await typeInto(input('Masculine plural, with niqqud'), 'גְּדוֹלִים');
      await typeInto(input('Feminine plural, with niqqud'), 'גְּדוֹלוֹת');

      expect(await addToDeck(requests)).toEqual({
        allowDuplicate: false,
        cardTypesToSuspend: [],
        fields: {
          ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
          Word: 'גדול',
          'Word pointed': 'גָּדוֹל',
          Meanings: 'big',
          Answer: 'גדול',
          'Answer pointed': 'גָּדוֹל',
          'Part of speech': 'adjective',
          Forms: 'feminine: גְּדוֹלָה<br>masculine plural: גְּדוֹלִים<br>feminine plural: גְּדוֹלוֹת',
        },
      });
    });

    test('sends its root', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'גדול', pointed: 'גָּדוֹל', gloss: 'big' });
      await choosePartOfSpeech('Adjective');
      await typeInto(input('Root, like דבר or ד.ב.ר'), 'גדל');

      expect(await addToDeck(requests)).toMatchObject({ fields: { Root: 'ג־ד־ל' } });
    });

    describe('with a root that is not only letters', () => {
      test('still needs the root', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'גדול', pointed: 'גָּדוֹל', gloss: 'big' });
        await choosePartOfSpeech('Adjective');
        await typeInto(input('Root, like דבר or ד.ב.ר'), 'gdl');
        expect(screen.getByText(wholeText('Still needed: root'))).toBeTruthy();
      });
    });

    test('asks for variants', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Adjective');
      expect(screen.getByRole('button', { name: OFFERS_VARIANT })).toBeTruthy();
    });

    describe('after switching away and back', () => {
      test('keeps its inputs', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Adjective');
        await typeInto(input('Feminine singular, with niqqud'), 'גְּדוֹלָה');
        await choosePartOfSpeech('Other');
        await choosePartOfSpeech('Adjective');
        expect(input('Feminine singular, with niqqud').value).toBe('גְּדוֹלָה');
      });
    });
  });

  describe('an adverb', () => {
    test('sends only its word, and asks for neither forms nor variants', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'מהר', pointed: 'מַהֵר', gloss: 'quickly' });
      await choosePartOfSpeech('Adverb');
      expect(screen.queryByLabelText('Other forms')).toBeNull();
      expect(screen.queryByLabelText(/^Root/)).toBeNull();
      expect(screen.queryByRole('button', { name: OFFERS_VARIANT })).toBeNull();

      expect(await addToDeck(requests)).toEqual({
        allowDuplicate: false,
        cardTypesToSuspend: [],
        fields: {
          ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
          Word: 'מהר',
          'Word pointed': 'מַהֵר',
          Meanings: 'quickly',
          Answer: 'מהר',
          'Answer pointed': 'מַהֵר',
          'Part of speech': 'adverb',
        },
      });
    });

    describe('after variants were typed under another part of speech', () => {
      test('sends them blank', async () => {
        const requests = await renderConnectedEditor();
        await fillInputs({ word: 'מהר', pointed: 'מַהֵר', gloss: 'quickly' });
        await choosePartOfSpeech('Other');
        await addVariant();
        await typeInto(noteField('Variant 1: English prompt'), 'quick');
        await choosePartOfSpeech('Adverb');

        expect(await addToDeck(requests)).toMatchObject({ fields: { 'Variant 1 prompt': '' } });
      });
    });
  });

  describe('a preposition', () => {
    test('sends the forms and variants typed for it', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'עם', pointed: 'עִם', gloss: 'with' });
      await choosePartOfSpeech('Preposition');
      await typeInto(noteField('Other forms'), 'me: אִתִּי');
      await addVariant();
      await typeInto(noteField('Variant 1: English prompt'), 'with me');
      await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), 'אִתִּי');

      expect(await addToDeck(requests)).toEqual({
        allowDuplicate: false,
        cardTypesToSuspend: [],
        fields: {
          ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
          Word: 'עם',
          'Word pointed': 'עִם',
          Meanings: 'with',
          Answer: 'עם',
          'Answer pointed': 'עִם',
          'Part of speech': 'preposition',
          Forms: 'me: אִתִּי',
          'Variant 1 prompt': 'with me',
          'Variant 1 answer': 'אִתִּי',
        },
      });
    });

    test('answers without a trailing maqaf', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'חוץ מ־', pointed: 'חוּץ מִ־', gloss: 'except for' });
      await choosePartOfSpeech('Preposition');

      expect(await addToDeck(requests)).toMatchObject({
        fields: { Word: 'חוץ מ־', Answer: 'חוץ מ', 'Part of speech': 'preposition' },
      });
    });
  });

  describe('a phrase', () => {
    test('sends its word and variants, and asks for no forms', async () => {
      const requests = await renderConnectedEditor();
      await fillInputs({ word: 'ברוך הבא', pointed: 'בָּרוּךְ הַבָּא', gloss: 'welcome' });
      await choosePartOfSpeech('Phrase');
      expect(screen.queryByLabelText('Other forms')).toBeNull();
      await addVariant();
      await typeInto(noteField('Variant 1: English prompt'), 'welcome (to a woman)');
      await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), 'בְּרוּכָה הַבָּאָה');

      expect(await addToDeck(requests)).toEqual({
        allowDuplicate: false,
        cardTypesToSuspend: [],
        fields: {
          ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
          Word: 'ברוך הבא',
          'Word pointed': 'בָּרוּךְ הַבָּא',
          Meanings: 'welcome',
          Answer: 'ברוך הבא',
          'Answer pointed': 'בָּרוּךְ הַבָּא',
          'Part of speech': 'phrase',
          'Variant 1 prompt': 'welcome (to a woman)',
          'Variant 1 answer': 'בְּרוּכָה הַבָּאָה',
        },
      });
    });
  });

  describe('the help under the part of speech', () => {
    test('folds a line for each choice, before and after one is chosen', async () => {
      await renderConnectedEditor();
      const fold = screen.getByText('Which part of speech?').closest('details');
      expect(fold?.open).toBe(false);
      expect(fold?.querySelectorAll('li')).toHaveLength(7);

      await choosePartOfSpeech('Verb');
      expect(screen.getByText('Which part of speech?').closest('details')).toBe(fold);
    });
  });

  describe('an irregular plural', () => {
    test('offers to fill the first free variant with it', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'שולחן', pointed: 'שֻׁלְחָן', gloss: 'table' });
      await chooseNoun('Masculine');
      await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
      await addVariant();
      await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), 'שֻׁלְחָן');

      const hint = screen.getByRole('region', { name: 'Irregular plural' });
      expect(hint.textContent).toContain('the noun is masculine, but its plural ends in ־ות');
      await fireEvent.click(within(hint).getByRole('button', { name: /as Variant 2/ }));

      expect(noteField('Variant 2: Hebrew answer, with niqqud').value).toBe('שֻׁלְחָנוֹת טוֹבִים');
      expect(noteField('Variant 2: English prompt').value).toBe('good tables');
      expect(hint.textContent).toContain('Variant 2 already has this plural.');
    });

    describe('when the free variant already has a prompt', () => {
      test('keeps the prompt', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'שולחן', pointed: 'שֻׁלְחָן', gloss: 'table' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
        await addVariant();
        await typeInto(noteField('Variant 1: English prompt'), 'tables');

        const hint = screen.getByRole('region', { name: 'Irregular plural' });
        await fireEvent.click(within(hint).getByRole('button', { name: /as Variant 1/ }));

        expect(noteField('Variant 1: Hebrew answer, with niqqud').value).toBe('שֻׁלְחָנוֹת טוֹבִים');
        expect(noteField('Variant 1: English prompt').value).toBe('tables');
      });
    });

    describe('once both variants hold other answers', () => {
      test('says so, and offers nothing', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'שולחן', pointed: 'שֻׁלְחָן', gloss: 'table' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
        await addVariant();
        await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), 'שֻׁלְחָן');
        await fireEvent.click(screen.getByRole('button', { name: '+ Another variant' }));
        await typeInto(noteField('Variant 2: Hebrew answer, with niqqud'), 'שֻׁלְחָן גָּדוֹל');

        const hint = screen.getByRole('region', { name: 'Irregular plural' });
        expect(hint.textContent).toContain('Both variants are in use.');
        expect(within(hint).queryByRole('button')).toBeNull();
      });
    });

    describe('for a regular plural', () => {
      test('offers nothing', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'כְּלָבִים');
        expect(screen.queryByRole('region', { name: 'Irregular plural' })).toBeNull();
      });
    });
  });

  describe('the pointed word', () => {
    describe('when it holds more than the word', () => {
      test('warns', async () => {
        const bayit = loadedNote('בית');
        await renderConnectedEditor(
          {},
          { ...bayit, fields: { ...bayit.fields, 'Part of speech': 'noun' } },
        );
        expect(input('Hebrew word, with niqqud').value).toBe('(ms) בַּיִת (mp)\u00a0בָּתִּים');
        expect(screen.getByText(/doesn't have the same letters/).textContent?.trim()).toBe(
          "The Hebrew word with niqqud doesn't have the same letters as בית.",
        );
      });
    });

    describe('when it spells the word', () => {
      test('says nothing', async () => {
        await renderConnectedEditor({}, kelevNote());
        expect(screen.queryByText(/doesn't have the same letters/)).toBeNull();
      });
    });

    describe('when a new note is mistyped', () => {
      test('warns', async () => {
        await renderConnectedEditor();
        await typeInto(input('Hebrew word, without niqqud'), 'דג');
        await choosePartOfSpeech('Other');
        await typeInto(input('Hebrew word, with niqqud'), 'דָּד');
        expect(screen.getByText(/doesn't have the same letters/)).toBeTruthy();
      });
    });
  });
});
