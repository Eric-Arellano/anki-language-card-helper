import { describe, expect, test } from 'vitest';
import { type CardDraft, emptyCardDraft } from '../draft.ts';
import type { Suggestions, SuggestRequest } from './requests.ts';
import {
  filledBlanks,
  isUnreadSuggestion,
  suggestBlocker,
  suggestRequest,
  suggestRequestBlocker,
} from './suggest.ts';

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

describe('suggestRequestBlocker', () => {
  test('asks for the word first', () => {
    expect(suggestRequestBlocker({ ...seferRequest, word: '' })).toBe(
      'Type the word and a meaning first.',
    );
  });

  test('asks for a meaning first', () => {
    expect(suggestRequestBlocker({ ...seferRequest, meanings: [] })).toBe(
      'Type the word and a meaning first.',
    );
  });

  test('allows asking with the word and a meaning', () => {
    expect(suggestRequestBlocker(seferRequest)).toBeUndefined();
  });

  describe('for a verb', () => {
    const lishmor: SuggestRequest = {
      word: 'לשמור',
      pointed: 'לִשְׁמֹר',
      partOfSpeech: 'verb',
      meanings: [{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }],
      forms: [],
    };

    test('asks for each meaning’s preposition first', () => {
      expect(suggestRequestBlocker(lishmor)).toBe(
        'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.',
      );
    });

    test('allows asking once every meaning has one', () => {
      expect(
        suggestRequestBlocker({
          ...lishmor,
          meanings: [
            { english: 'to keep', preposition: 'את' },
            { english: 'to guard', preposition: 'none' },
          ],
        }),
      ).toBeUndefined();
    });
  });
});

describe('suggestBlocker', () => {
  test('refuses what the request itself can’t ask', () => {
    expect(suggestBlocker({ ...seferRequest, word: '' }, [blankRow])).toBe(
      'Type the word and a meaning first.',
    );
  });

  test('blocks once an example is filled', () => {
    expect(suggestBlocker(seferRequest, [newBook])).toBe(
      'This word already has examples. Clear them to have Claude suggest new ones.',
    );
  });

  test('allows asking while every example is blank', () => {
    expect(suggestBlocker(seferRequest, [blankRow])).toBeUndefined();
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
              meanings: [
                { english: 'to keep', preposition: 'את' },
                { english: ' to guard ', preposition: 'על' },
              ],
            },
          },
          'verb',
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את' },
        { english: 'to guard', preposition: 'על' },
      ]);
    });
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

describe('filledBlanks', () => {
  test('fills the examples while every row is blank', () => {
    expect(filledBlanks(seferSuggestions, [blankRow])).toEqual(seferSuggestions);
  });

  test('leaves the examples once any row is typed', () => {
    expect(filledBlanks(seferSuggestions, [blankRow, newBook])).toEqual({});
  });

  test('fills nothing from an empty reply', () => {
    expect(filledBlanks({}, [blankRow])).toEqual({});
  });
});

describe('isUnreadSuggestion', () => {
  test('is true while the examples are as Claude wrote them', () => {
    expect(
      isUnreadSuggestion(seferSuggestions.examples, [...(seferSuggestions.examples ?? [])]),
    ).toBe(true);
  });

  test('is false once a row is edited', () => {
    expect(isUnreadSuggestion(seferSuggestions.examples, [newBook])).toBe(false);
  });

  test('is false when Claude wrote none', () => {
    expect(isUnreadSuggestion(undefined, [blankRow])).toBe(false);
  });
});
