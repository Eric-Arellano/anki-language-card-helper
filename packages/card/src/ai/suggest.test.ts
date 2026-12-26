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
  readingHint: 'קראתי ספר',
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
    expect(suggestBlocker({ ...seferRequest, word: '' }, seferDraft())).toBe(
      'Type the word and a meaning first.',
    );
  });

  test('blocks once the examples and both hints are filled', () => {
    expect(
      suggestBlocker(
        seferRequest,
        seferDraft({
          examples: [newBook],
          edits: { writingHint: 'something you read', readingHint: 'קראתי ספר' },
        }),
      ),
    ).toBe('The examples and both hints are filled. Clear one to have it suggested again.');
  });

  test('allows asking while any of the three is blank', () => {
    expect(suggestBlocker(seferRequest, seferDraft())).toBeUndefined();
    expect(
      suggestBlocker(seferRequest, seferDraft({ edits: { writingHint: 'a', readingHint: 'ב' } })),
    ).toBeUndefined();
    expect(
      suggestBlocker(
        seferRequest,
        seferDraft({ examples: [newBook], edits: { writingHint: 'a' } }),
      ),
    ).toBeUndefined();
    expect(
      suggestBlocker(
        seferRequest,
        seferDraft({ examples: [newBook], edits: { writingHint: 'a', readingHint: ' ' } }),
      ),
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
  test('fills every blank the reply has', () => {
    expect(filledBlanks(seferSuggestions, {}, [blankRow])).toEqual(seferSuggestions);
  });

  test('leaves a hint the human typed during the call', () => {
    expect(filledBlanks(seferSuggestions, { readingHint: 'ספר טוב' }, [blankRow])).toEqual({
      examples: seferSuggestions.examples,
    });
  });

  test('fills a hint of only spaces', () => {
    expect(filledBlanks(seferSuggestions, { readingHint: '  ' }, [newBook])).toEqual({
      readingHint: 'קראתי ספר',
    });
  });

  test('leaves the examples once any row is typed', () => {
    expect(filledBlanks(seferSuggestions, {}, [blankRow, newBook])).toEqual({
      readingHint: 'קראתי ספר',
    });
  });

  test('fills nothing from an empty reply', () => {
    expect(filledBlanks({}, {}, [blankRow])).toEqual({});
  });
});

describe('isUnreadSuggestion', () => {
  describe('the examples', () => {
    test('are unread while they are as Claude wrote them', () => {
      expect(
        isUnreadSuggestion('examples', seferSuggestions, {}, [
          ...(seferSuggestions.examples ?? []),
        ]),
      ).toBe(true);
    });

    test('are read once a row is edited', () => {
      expect(isUnreadSuggestion('examples', seferSuggestions, {}, [newBook])).toBe(false);
    });

    test('are not a suggestion when Claude wrote none', () => {
      expect(isUnreadSuggestion('examples', {}, {}, [blankRow])).toBe(false);
    });
  });

  describe('a hint', () => {
    test('is unread while it is as Claude wrote it', () => {
      expect(
        isUnreadSuggestion('readingHint', seferSuggestions, { readingHint: 'קראתי ספר' }, []),
      ).toBe(true);
    });

    test('is read once edited', () => {
      expect(
        isUnreadSuggestion('readingHint', seferSuggestions, { readingHint: 'קראתי' }, []),
      ).toBe(false);
    });

    test('is not a suggestion when Claude wrote none', () => {
      expect(isUnreadSuggestion('writingHint', seferSuggestions, {}, [])).toBe(false);
    });
  });

  test('is never true of a field Claude does not suggest', () => {
    expect(isUnreadSuggestion('forms', seferSuggestions, { forms: 'קראתי ספר' }, [])).toBe(false);
  });
});
