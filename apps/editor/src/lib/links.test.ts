import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import {
  buildLinkUrl,
  LINKS,
  meaningImageSearches,
  promptImageSearches,
  wiktionaryPage,
} from './links.ts';

describe('buildLinkUrl', () => {
  test('fills and encodes the word', () => {
    expect(buildLinkUrl(LINKS.wiktionary, ' כלב ')).toBe(
      'https://en.wiktionary.org/wiki/%D7%9B%D7%9C%D7%91#Hebrew',
    );
  });

  test('fills and encodes English for the English images', () => {
    expect(buildLinkUrl(LINKS['images-en'], 'dog & cat')).toBe(
      'https://www.google.com/search?udm=2&q=dog%20%26%20cat',
    );
  });

  describe('when the text is blank', () => {
    test('has no link', () => {
      expect(buildLinkUrl(LINKS['images-en'], ' ')).toBeUndefined();
    });
  });
});

describe('meaningImageSearches', () => {
  // Meanings as Wiktionary words them, except the last.
  test.each([
    ['girl (female child)', 'girl'],
    ['(uncountable) water', 'water'],
    ['dog (female), bitch', 'dog'],
    ['To tackle (a task).', 'To tackle'],
    [
      'father (a male parent, especially of a human; a male who parents a child (which he has sired, adopted, fostered, etc.))',
      'father',
    ],
    ['good morning', 'good morning'],
  ])('for “%s” is “%s”', (meaning, search) => {
    expect(meaningImageSearches([{ english: meaning }])).toEqual([search]);
  });

  test('is the whole of a meaning that is only a bracket', () => {
    expect(meaningImageSearches([{ english: ' (slang) ' }])).toEqual(['(slang)']);
  });

  test('are one for meanings that only their brackets tell apart', () => {
    expect(
      meaningImageSearches([
        { english: 'hard (difficult)' },
        { english: 'hard (resistant to pressure)' },
        { english: 'hard-boiled' },
      ]),
    ).toEqual(['hard', 'hard-boiled']);
  });

  test('are what Claude suggested, where it did', () => {
    const easy = 'easy (not difficult)';
    const imageSearch = { phrase: 'child riding bicycle', wordings: [easy] };
    expect(
      meaningImageSearches([{ english: 'light' }, { english: easy, claude: { imageSearch } }]),
    ).toEqual(['light', 'child riding bicycle']);
  });

  test('leave out a blank row, and a meaning off the card', () => {
    const offCard = { english: 'easy', key: 'easy', definitions: ['easy'], onCard: 'no' } as const;
    expect(meaningImageSearches([{ english: 'light' }, offCard, { english: ' ' }])).toEqual([
      'light',
    ]);
  });
});

describe('promptImageSearches', () => {
  test.each([
    ['female dog', ['female dog']],
    ['good airports', ['airports']],
    ['good babies, infants', ['babies', 'infants']],
    ['sisters, nurses', ['sisters', 'nurses']],
    ['good paths/journeys', ['paths', 'journeys']],
    ['good streets (not כביש)', ['streets']],
    ['(Modern Israeli) good streets', ['streets']],
    ['Days: the period between dawn and dusk', ['Days']],
    ['cars (formal register, plural)', ['cars']],
  ])('for “%s” are %j', (prompt, searches) => {
    expect(promptImageSearches(prompt)).toEqual(searches);
  });

  test('leave out a bracket or a synonym still being typed', () => {
    expect(promptImageSearches('cars (formal reg')).toEqual(['cars']);
    expect(promptImageSearches('sisters, ')).toEqual(['sisters']);
  });

  test('keep a prompt that is only “good” or only a bracket', () => {
    expect(promptImageSearches('good ')).toEqual(['good']);
    expect(promptImageSearches('(plural)')).toEqual(['(plural)']);
  });

  test('are none for a blank prompt', () => {
    expect(promptImageSearches(' ')).toEqual([]);
  });
});

describe('wiktionaryPage', () => {
  const diber = realEntry('דיבר', 'verb');
  const kelev = realEntry('כלב', 'noun');

  function lookup(
    candidates: DictionaryCandidate[],
    { match = 'exact', titleHasEntry = false }: Partial<DictionaryLookup> = {},
  ): DictionaryLookup {
    return { match, candidates, titleHasEntry };
  }

  const none = { verbPast: undefined, picked: undefined, lookup: undefined };

  test('is the picked entry’s', () => {
    expect(
      wiktionaryPage({ ...none, word: 'לדבר', picked: diber, lookup: lookup([diber, kelev]) }),
    ).toEqual({ title: 'דיבר', hasEntry: true });
  });

  test('is the word’s own, without niqqud, while it has one', () => {
    expect(
      wiktionaryPage({
        ...none,
        word: 'כְּלָבִים',
        verbPast: 'דיבר',
        lookup: lookup([kelev], { titleHasEntry: true }),
      }),
    ).toEqual({ title: 'כלבים', hasEntry: true });
  });

  describe('for an infinitive', () => {
    test('is the verb’s past', () => {
      expect(
        wiktionaryPage({ ...none, word: 'לדבר', verbPast: ' דיבר ', lookup: lookup([kelev]) }),
      ).toEqual({ title: 'דיבר', hasEntry: undefined });
    });

    test('is the sole lemma’s while the past is blank', () => {
      expect(
        wiktionaryPage({ ...none, word: 'לדבר', verbPast: '', lookup: lookup([diber]) }),
      ).toEqual({ title: 'דיבר', hasEntry: true });
    });
  });

  describe('when the lemmas have two titles', () => {
    test('is the word’s, marked as missing', () => {
      expect(wiktionaryPage({ ...none, word: 'לדבר', lookup: lookup([diber, kelev]) })).toEqual({
        title: 'לדבר',
        hasEntry: false,
      });
    });
  });

  describe('when the lemmas are only spelled alike', () => {
    test('is the word’s, marked as missing', () => {
      expect(
        wiktionaryPage({ ...none, word: 'דבר', lookup: lookup([diber], { match: 'possible' }) }),
      ).toEqual({ title: 'דבר', hasEntry: false });
    });
  });

  describe('before the lookup answers', () => {
    test('is the word’s, unmarked', () => {
      expect(wiktionaryPage({ ...none, word: 'לדבר' })).toEqual({
        title: 'לדבר',
        hasEntry: undefined,
      });
    });
  });
});
