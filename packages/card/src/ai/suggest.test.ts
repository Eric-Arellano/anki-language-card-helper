import { describe, expect, test } from 'vitest';
import { type CardDraft, emptyCardDraft } from '../draft.ts';
import type { Example } from '../examples.ts';
import type { Suggestions, SuggestRequest } from './requests.ts';
import { examplesSuggestion, suggestRequest } from './suggest.ts';

// As Claude's suggestions come back for סֵפֶר, from the captured reply in `tests/fixtures/claude/`.
const seferSuggestions: Suggestions = {
  examples: [
    { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
    { hebrew: 'ספר בישול', english: 'cookbook' },
    { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
  ],
};

const seferRequest: SuggestRequest = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }],
  forms: [],
};

const newBook = { hebrew: 'ספר חדש.', english: 'A new book.' };
const blankRow = { hebrew: '', english: '' };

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

  describe('while every example is blank', () => {
    function suggestionFor(request: SuggestRequest) {
      return examplesSuggestion(request, [blankRow], undefined);
    }

    test('asks for the word first', () => {
      expect(suggestionFor({ ...seferRequest, word: '' })).toEqual(NEEDS_WORD_AND_MEANING);
    });

    test('asks for a meaning first', () => {
      expect(suggestionFor({ ...seferRequest, meanings: [] })).toEqual(NEEDS_WORD_AND_MEANING);
    });

    test('is possible with the word and a meaning', () => {
      expect(suggestionFor(seferRequest)).toEqual({ kind: 'possible' });
    });

    test('waits for the preposition of each of a verb’s meanings', () => {
      const lishmor: SuggestRequest = {
        word: 'לשמור',
        pointed: 'לִשְׁמֹר',
        partOfSpeech: 'verb',
        meanings: [{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }],
        forms: [],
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
    const written = seferSuggestions.examples ?? [];

    test.each<[string, Example[]]>([
      ['as Claude left them', written],
      ['with the Hebrew of each edited', written.map((each) => ({ ...each, hebrew: 'ספר טוב' }))],
      ['with the English of each edited', written.map((each) => ({ ...each, english: 'A book' }))],
      ['with only one of them left', [newBook, ...written.slice(0, 1)]],
    ])('is done %s', (_, examples) => {
      expect(examplesSuggestion(seferRequest, examples, written)).toEqual({ kind: 'done' });
    });

    test('is possible again once they are cleared', () => {
      expect(examplesSuggestion(seferRequest, [blankRow], written)).toEqual({ kind: 'possible' });
    });

    test('is nothing once the learner replaced them all', () => {
      expect(examplesSuggestion(seferRequest, [newBook], written)).toBeUndefined();
    });
  });

  test('is nothing for the learner’s own, whatever the word lacks', () => {
    expect(
      examplesSuggestion({ ...seferRequest, word: '' }, [blankRow, newBook], undefined),
    ).toBeUndefined();
  });
});

describe('suggestRequest', () => {
  test('sends the trimmed word, its niqqud, its meanings and its forms', () => {
    const draft = seferDraft();
    expect(
      suggestRequest(
        {
          ...draft,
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
      pointed: 'סֵפֶר',
      partOfSpeech: 'noun',
      meanings: [{ english: 'book' }, { english: 'volume' }],
      forms: [{ label: 'plural', form: 'סְפָרִים' }],
    });
  });

  test('leaves the word blank while it is English', () => {
    const draft = seferDraft();
    const inEnglish = { ...draft, inputs: { ...draft.inputs, word: 'book' } };
    expect(suggestRequest(inEnglish, 'noun').word).toBe('');
  });

  describe('for a verb', () => {
    test('sends each meaning with its preposition', () => {
      const draft = seferDraft();
      expect(
        suggestRequest(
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
        pointed: 'לִשְׁמֹר',
        partOfSpeech: 'verb',
        meanings: [
          { english: 'to keep', preposition: 'את' },
          { english: 'to guard', preposition: 'על' },
        ],
        forms: [],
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
    expect(suggestRequest(lifnei, 'preposition').forms).toEqual([{ label: 'me', form: 'לְפָנַי' }]);
  });

  test('leaves out a preposition kept from when the word was a verb', () => {
    const draft = seferDraft();
    expect(
      suggestRequest(
        {
          ...draft,
          inputs: { ...draft.inputs, meanings: [{ english: 'book', preposition: 'את' }] },
        },
        'noun',
      ).meanings,
    ).toEqual([{ english: 'book' }]);
  });
});
