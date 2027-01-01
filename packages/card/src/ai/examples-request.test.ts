import { describe, expect, test } from 'vitest';
import { type CardDraft, emptyCardDraft } from '../draft.ts';
import { examplesRequest, examplesSuggestion, isStillAsked } from './examples-request.ts';
import type { ExamplesRequest } from './requests.ts';

const seferRequest: ExamplesRequest = {
  word: 'ספר',
  wordPointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }],
  forms: [],
  examples: [],
};

const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };

function seferDraft(changes: Partial<CardDraft> = {}): CardDraft {
  const empty = emptyCardDraft();
  return {
    ...empty,
    inputs: {
      ...empty.inputs,
      word: 'ספר',
      wordPointed: 'סֵפֶר',
      meanings: [{ english: 'book' }],
      partOfSpeech: 'noun',
      noun: { ...empty.inputs.noun, gender: 'm' },
    },
    ...changes,
  };
}

describe('examplesSuggestion', () => {
  const NEEDS_WORD_AND_MEANING = { kind: 'blocked', reason: 'Type the word and a meaning first.' };

  describe('before Claude writes any', () => {
    function suggestionFor(request: ExamplesRequest) {
      return examplesSuggestion(request, undefined);
    }

    test('asks for the word first', () => {
      expect(suggestionFor({ ...seferRequest, word: '' })).toEqual(NEEDS_WORD_AND_MEANING);
    });

    test('asks for a meaning first', () => {
      expect(suggestionFor({ ...seferRequest, meanings: [] })).toEqual(NEEDS_WORD_AND_MEANING);
    });

    test('is possible with the word and a meaning, whatever examples it has', () => {
      expect(suggestionFor(seferRequest)).toEqual({ kind: 'possible' });
      expect(suggestionFor({ ...seferRequest, examples: [newBook] })).toEqual({ kind: 'possible' });
    });

    test('waits for the preposition of each of a verb’s meanings', () => {
      const lishmor: ExamplesRequest = {
        word: 'לשמור',
        wordPointed: 'לִשְׁמֹר',
        partOfSpeech: 'verb',
        meanings: [{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }],
        forms: [],
        examples: [],
      };
      expect(suggestionFor(lishmor)).toEqual({
        kind: 'blocked',
        reason:
          'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.',
      });
      expect(
        suggestionFor({
          ...lishmor,
          meanings: [
            { english: 'to keep', preposition: 'את' },
            { english: 'to guard', preposition: 'none' },
          ],
        }),
      ).toEqual({ kind: 'possible' });
    });
  });

  describe('once Claude wrote them', () => {
    const answered: ExamplesRequest = { ...seferRequest, examples: [newBook] };

    test('is done while the word stays as it was', () => {
      expect(examplesSuggestion({ ...answered }, answered)).toEqual({ kind: 'done' });
    });

    test.each<[string, Partial<ExamplesRequest>]>([
      ['an example is edited', { examples: [{ ...newBook, english: 'A new book!' }] }],
      ['an example is removed', { examples: [] }],
      ['a meaning is added', { meanings: [{ english: 'book' }, { english: 'volume' }] }],
      ['the word changes', { word: 'ספרים' }],
    ])('is possible again once %s', (_, change) => {
      expect(examplesSuggestion({ ...answered, ...change }, answered)).toEqual({
        kind: 'possible',
      });
    });
  });
});

describe('isStillAsked', () => {
  test('ignores the examples, but no other change', () => {
    expect(isStillAsked(seferRequest, { ...seferRequest, examples: [newBook] })).toBe(true);
    expect(isStillAsked(seferRequest, { ...seferRequest, wordPointed: '' })).toBe(false);
  });
});

describe('examplesRequest', () => {
  test('sends the trimmed word, its niqqud, its meanings, its forms and its examples', () => {
    const draft = seferDraft();
    expect(
      examplesRequest(
        {
          ...draft,
          examples: [
            { hebrew: '', english: ' ' },
            { hebrew: ' ספר חדש. ', english: 'A new book.' },
          ],
          inputs: {
            ...draft.inputs,
            word: ' ספר ',
            wordPointed: ' סֵפֶר ',
            meanings: [{ english: 'book' }, { english: ' ' }, { english: ' volume ' }],
            noun: { ...draft.inputs.noun, plural: 'סְפָרִים' },
          },
        },
        'noun',
      ),
    ).toEqual({
      word: 'ספר',
      wordPointed: 'סֵפֶר',
      partOfSpeech: 'noun',
      meanings: [{ english: 'book' }, { english: 'volume' }],
      forms: [{ label: 'plural', form: 'סְפָרִים' }],
      examples: [newBook],
    });
  });

  test('leaves the word blank while it is English', () => {
    const draft = seferDraft();
    const inEnglish = { ...draft, inputs: { ...draft.inputs, word: 'book' } };
    expect(examplesRequest(inEnglish, 'noun').word).toBe('');
  });

  describe('for a verb', () => {
    test('sends each meaning with its preposition', () => {
      const draft = seferDraft();
      expect(
        examplesRequest(
          {
            ...draft,
            inputs: {
              ...draft.inputs,
              partOfSpeech: 'verb',
              word: 'לשמור',
              wordPointed: 'לִשְׁמֹר',
              meanings: [
                { english: 'to keep', preposition: 'את' },
                { english: ' to guard ', preposition: 'על' },
              ],
            },
          },
          'verb',
        ),
      ).toEqual({
        word: 'לשמור',
        wordPointed: 'לִשְׁמֹר',
        partOfSpeech: 'verb',
        meanings: [
          { english: 'to keep', preposition: 'את' },
          { english: 'to guard', preposition: 'על' },
        ],
        forms: [],
        examples: [],
      });
    });
  });

  test('sends the forms typed into Forms', () => {
    const draft = seferDraft();
    const lifnei: CardDraft = {
      ...draft,
      inputs: { ...draft.inputs, word: 'לפני', partOfSpeech: 'preposition' },
      edits: { forms: 'me: לְפָנַי' },
    };
    expect(examplesRequest(lifnei, 'preposition').forms).toEqual([{ label: 'me', form: 'לְפָנַי' }]);
  });

  test('leaves out a preposition kept from when the word was a verb', () => {
    const draft = seferDraft();
    expect(
      examplesRequest(
        {
          ...draft,
          inputs: { ...draft.inputs, meanings: [{ english: 'book', preposition: 'את' }] },
        },
        'noun',
      ).meanings,
    ).toEqual([{ english: 'book' }]);
  });
});
