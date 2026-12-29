import { describe, expect, test } from 'vitest';
import {
  type CardInputsDraft,
  completeInputs,
  draftRoot,
  inputName,
  missingInputs,
  wordLabel,
} from './inputs.ts';
import type { AdjectiveInputs } from './parts-of-speech/adjective.ts';
import type { NounDraft } from './parts-of-speech/noun.ts';
import type { VerbDraft } from './parts-of-speech/verb.ts';

const noun: NounDraft = {
  gender: undefined,
  pluralOnly: false,
  plural: 'כְּלָבִים',
  feminine: 'כַּלְבָּה',
  femininePlural: 'כְּלָבוֹת',
};

const verb: VerbDraft = {
  binyan: "pi'el",
  pastPointed: 'דִּבֵּר',
  pastUnpointed: 'דיבר',
  present: 'מְדַבֵּר',
  future: 'יְדַבֵּר',
};

const adjective: AdjectiveInputs = {
  feminine: 'גְּדוֹלָה',
  masculinePlural: 'גְּדוֹלִים',
  femininePlural: 'גְּדוֹלוֹת',
};

const dagDraft: CardInputsDraft = {
  word: 'דג',
  partOfSpeech: 'other',
  meanings: [{ english: 'fish' }],
  wordPointed: 'דָּג',
  root: 'ד.ב.ר',
  noun,
  verb,
  adjective,
};

const ledaberDraft: CardInputsDraft = {
  ...dagDraft,
  word: 'לדבר',
  partOfSpeech: 'verb',
  meanings: [{ english: 'to speak', preposition: 'עם' }],
  wordPointed: 'לְדַבֵּר',
};

describe('wordLabel', () => {
  test.each([
    ['nothing', undefined, verb, 'Hebrew word, with niqqud'],
    ['a noun', 'noun', verb, 'Hebrew word, with niqqud'],
    ['a verb', 'verb', verb, 'Infinitive, with niqqud'],
    ['a verb before its binyan', 'verb', { ...verb, binyan: undefined }, 'Infinitive, with niqqud'],
    [
      'a verb without an infinitive',
      'verb',
      { ...verb, binyan: "pu'al" },
      'Past for “he”, with niqqud',
    ],
    ['an adjective', 'adjective', verb, 'Masculine singular, with niqqud'],
  ] as const)('names the form of %s', (_, partOfSpeech, verbDraft, label) => {
    expect(wordLabel({ partOfSpeech, verb: verbDraft }, 'with')).toBe(label);
  });
});

describe('inputName', () => {
  test("names the word's inputs as their labels do", () => {
    const draft: CardInputsDraft = { ...dagDraft, partOfSpeech: 'verb', verb };
    expect(inputName('word', draft)).toBe('infinitive without niqqud');
    expect(inputName('wordPointed', draft)).toBe('infinitive with niqqud');
  });

  test('names any other input alike for every part of speech', () => {
    expect(inputName('binyan', { ...dagDraft, partOfSpeech: 'verb', verb })).toBe('binyan');
  });
});

describe('missingInputs', () => {
  test('lists the blank inputs in the order the editor shows them', () => {
    expect(
      missingInputs({
        ...dagDraft,
        word: ' ',
        meanings: [{ english: '' }],
        partOfSpeech: undefined,
      }),
    ).toEqual(['word', 'meanings', 'partOfSpeech']);
  });

  describe.each(['adjective', 'adverb', 'preposition', 'phrase', 'other'] as const)(
    'for a word of part of speech %s without niqqud',
    (partOfSpeech) => {
      test('lists none', () => {
        expect(missingInputs({ ...dagDraft, partOfSpeech, wordPointed: '' })).toEqual([]);
      });
    },
  );

  describe.each(['dog', '3'])('while the word is “%s”', (word) => {
    test('lists the word, which has to be Hebrew', () => {
      expect(missingInputs({ ...dagDraft, word })).toEqual(['word']);
    });
  });

  describe('when every input is filled', () => {
    test('lists none', () => {
      expect(missingInputs(dagDraft)).toEqual([]);
    });
  });

  describe('while every meaning is blank', () => {
    test('lists the meaning', () => {
      expect(missingInputs({ ...dagDraft, meanings: [{ english: '' }, { english: ' ' }] })).toEqual(
        ['meanings'],
      );
    });
  });

  describe('for a noun', () => {
    test('requires a gender, but no niqqud', () => {
      expect(missingInputs({ ...dagDraft, partOfSpeech: 'noun', wordPointed: '' })).toEqual([
        'gender',
      ]);
    });
  });

  describe('for a verb', () => {
    test('requires a past and binyan, but no preposition or niqqud', () => {
      expect(
        missingInputs({
          ...ledaberDraft,
          meanings: [{ english: 'to speak' }],
          wordPointed: '',
          root: '',
          verb: { ...verb, pastPointed: ' ', pastUnpointed: ' ', binyan: undefined },
        }),
      ).toEqual(['pastUnpointed', 'binyan']);
    });

    test('requires the pointed word first once its past has niqqud', () => {
      expect(
        missingInputs({
          ...ledaberDraft,
          wordPointed: ' ',
          verb: { ...verb, pastUnpointed: '', binyan: undefined },
        }),
      ).toEqual(['wordPointed', 'pastUnpointed', 'binyan']);
    });

    test('ignores a pointed past left over from a binyan with an infinitive', () => {
      expect(
        missingInputs({ ...ledaberDraft, wordPointed: '', verb: { ...verb, binyan: "pu'al" } }),
      ).toEqual([]);
    });

    test("doesn't require a past for a binyan without an infinitive", () => {
      expect(
        missingInputs({ ...ledaberDraft, verb: { ...verb, binyan: "pu'al", pastUnpointed: '' } }),
      ).toEqual([]);
    });
  });

  describe.each(['noun', 'verb', 'adjective'] as const)('for a %s', (partOfSpeech) => {
    const draft = { ...ledaberDraft, partOfSpeech, noun: { ...noun, gender: 'm' as const } };

    test('allows a blank root', () => {
      expect(missingInputs({ ...draft, root: ' ' })).toEqual([]);
    });

    test('counts a root that is not only letters as missing', () => {
      expect(missingInputs({ ...draft, root: 'דִּבֵּר' })).toEqual(['root']);
    });
  });

  describe('for a part of speech that shows no root', () => {
    test('ignores one left over from another', () => {
      expect(missingInputs({ ...dagDraft, root: 'דִּבֵּר' })).toEqual([]);
    });
  });
});

describe('completeInputs', () => {
  test('returns the inputs once every one is filled', () => {
    expect(completeInputs(dagDraft)).toEqual({
      word: 'דג',
      partOfSpeech: 'other',
      meanings: [{ english: 'fish' }],
      wordPointed: 'דָּג',
    });
  });

  describe('with blank and padded meanings', () => {
    test('keeps the filled ones, trimmed', () => {
      expect(
        completeInputs({
          ...dagDraft,
          meanings: [
            { english: '' },
            { english: ' fish ' },
            { english: ' ' },
            { english: 'Pisces' },
          ],
        }),
      ).toEqual({
        word: 'דג',
        partOfSpeech: 'other',
        meanings: [{ english: 'fish' }, { english: 'Pisces' }],
        wordPointed: 'דָּג',
      });
    });
  });

  describe.each(['adverb', 'preposition', 'phrase'] as const)(
    'for a word of part of speech %s',
    (partOfSpeech) => {
      test('returns only the word and its meanings', () => {
        expect(completeInputs({ ...dagDraft, partOfSpeech })).toEqual({
          word: 'דג',
          partOfSpeech,
          meanings: [{ english: 'fish' }],
          wordPointed: 'דָּג',
        });
      });
    },
  );

  describe('for an adjective', () => {
    test('returns its forms', () => {
      expect(completeInputs({ ...dagDraft, partOfSpeech: 'adjective' })).toEqual({
        word: 'דג',
        partOfSpeech: 'adjective',
        meanings: [{ english: 'fish' }],
        wordPointed: 'דָּג',
        root: 'ד־ב־ר',
        adjective,
      });
    });
  });

  describe('for a masculine noun', () => {
    test('returns its feminine counterpart too', () => {
      expect(
        completeInputs({ ...dagDraft, partOfSpeech: 'noun', noun: { ...noun, gender: 'm' } }),
      ).toEqual({
        word: 'דג',
        partOfSpeech: 'noun',
        meanings: [{ english: 'fish' }],
        wordPointed: 'דָּג',
        root: 'ד־ב־ר',
        noun: { ...noun, gender: 'm' },
      });
    });
  });

  describe('for a feminine noun', () => {
    test('drops the feminine counterpart typed under masculine', () => {
      expect(
        completeInputs({ ...dagDraft, partOfSpeech: 'noun', noun: { ...noun, gender: 'f' } }),
      ).toEqual({
        word: 'דג',
        partOfSpeech: 'noun',
        meanings: [{ english: 'fish' }],
        wordPointed: 'דָּג',
        root: 'ד־ב־ר',
        noun: { pluralOnly: false, gender: 'f', plural: 'כְּלָבִים' },
      });
    });
  });

  describe('for a noun that is only plural', () => {
    test('drops every form', () => {
      expect(
        completeInputs({
          ...dagDraft,
          partOfSpeech: 'noun',
          noun: { ...noun, gender: 'm', pluralOnly: true },
        }),
      ).toEqual({
        word: 'דג',
        partOfSpeech: 'noun',
        meanings: [{ english: 'fish' }],
        wordPointed: 'דָּג',
        root: 'ד־ב־ר',
        noun: { pluralOnly: true, gender: 'm' },
      });
    });
  });

  describe('for a verb', () => {
    test('returns its prepositions, binyan, forms and root, joined with maqafs', () => {
      expect(completeInputs(ledaberDraft)).toEqual({
        word: 'לדבר',
        partOfSpeech: 'verb',
        meanings: [{ english: 'to speak', preposition: 'עם' }],
        wordPointed: 'לְדַבֵּר',
        root: 'ד־ב־ר',
        verb,
      });
    });
  });

  describe('for a verb with blank forms', () => {
    test('needs none of them', () => {
      expect(
        completeInputs({
          ...ledaberDraft,
          verb: { ...verb, pastPointed: '', present: '', future: '' },
        }),
      ).toMatchObject({ verb: { pastPointed: '', present: '', future: '' } });
    });
  });

  describe('for a verb while its past without niqqud is blank', () => {
    test('returns nothing', () => {
      expect(
        completeInputs({ ...ledaberDraft, verb: { ...verb, pastUnpointed: '' } }),
      ).toBeUndefined();
    });
  });

  describe("for a pu'al, which has no infinitive", () => {
    test('drops both pasts, since the word is its past', () => {
      const dubar = {
        ...ledaberDraft,
        word: 'דובר',
        wordPointed: 'דֻּבַּר',
        verb: { ...verb, binyan: "pu'al" as const, pastPointed: 'דֻּבַּר', present: '', future: '' },
      };
      expect(completeInputs(dubar)).toEqual({
        word: 'דובר',
        partOfSpeech: 'verb',
        meanings: [{ english: 'to speak', preposition: 'עם' }],
        wordPointed: 'דֻּבַּר',
        root: 'ד־ב־ר',
        verb: { binyan: "pu'al", present: '', future: '' },
      });
    });
  });

  describe('for a verb with a blank root', () => {
    test('returns a blank root', () => {
      expect(completeInputs({ ...ledaberDraft, root: '' })).toMatchObject({ root: '' });
    });
  });

  describe('for a verb with meanings that take different prepositions, or none', () => {
    test('returns each meaning’s, leaving out a blank row', () => {
      expect(
        completeInputs({
          ...ledaberDraft,
          meanings: [
            { english: ' to talk with ', preposition: 'עם' },
            { english: '', preposition: 'את' },
            { english: 'to talk about', preposition: 'על' },
            { english: 'to speak', preposition: 'none' },
          ],
        })?.meanings,
      ).toEqual([
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to talk about', preposition: 'על' },
        { english: 'to speak', preposition: 'none' },
      ]);
    });
  });

  describe('for a noun whose meanings kept prepositions from when it was a verb', () => {
    test('drops them', () => {
      expect(
        completeInputs({
          ...ledaberDraft,
          partOfSpeech: 'noun',
          noun: { ...noun, gender: 'm' },
        })?.meanings,
      ).toStrictEqual([{ english: 'to speak' }]);
    });
  });

  describe('for a verb while its binyan is unchosen', () => {
    test('returns nothing', () => {
      expect(
        completeInputs({ ...ledaberDraft, verb: { ...verb, binyan: undefined } }),
      ).toBeUndefined();
    });
  });

  describe('while an input is blank', () => {
    test('returns nothing', () => {
      expect(completeInputs({ ...dagDraft, meanings: [{ english: ' ' }] })).toBeUndefined();
    });
  });

  describe('while the part of speech is unchosen', () => {
    test('returns nothing', () => {
      expect(completeInputs({ ...dagDraft, partOfSpeech: undefined })).toBeUndefined();
    });
  });

  describe('for a noun while its gender is unchosen', () => {
    test('returns nothing', () => {
      expect(completeInputs({ ...dagDraft, partOfSpeech: 'noun' })).toBeUndefined();
    });
  });
});

describe('draftRoot', () => {
  describe.each(['noun', 'verb', 'adjective'] as const)('for a %s', (partOfSpeech) => {
    test('formats the typed root', () => {
      expect(draftRoot({ ...ledaberDraft, partOfSpeech })).toBe('ד־ב־ר');
    });

    test('has none while the root is blank or mistyped', () => {
      expect(draftRoot({ ...ledaberDraft, partOfSpeech, root: ' ' })).toBeUndefined();
      expect(draftRoot({ ...ledaberDraft, partOfSpeech, root: 'דִּבֵּר' })).toBeUndefined();
    });
  });

  describe('for a part of speech that shows no root', () => {
    test('ignores one left over from another', () => {
      expect(draftRoot(dagDraft)).toBeUndefined();
      expect(draftRoot({ ...dagDraft, partOfSpeech: undefined })).toBeUndefined();
    });
  });
});
