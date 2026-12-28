import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { buildLinkUrl, LINKS, promptImageSearch, wiktionaryPage } from './links.ts';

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

describe('promptImageSearch', () => {
  test.each([
    ['female dog', 'female dog'],
    ['good airports', 'airports'],
    ['good babies, infants', 'babies'],
    ['sisters, nurses', 'sisters'],
    ['good paths/journeys', 'paths'],
    ['good streets (not כביש)', 'streets'],
    ['cars (formal register, plural)', 'cars'],
  ])('searches “%s” for “%s”', (prompt, search) => {
    expect(promptImageSearch(prompt)).toBe(search);
  });

  test('leaves out a bracket still being typed', () => {
    expect(promptImageSearch('cars (formal reg')).toBe('cars');
  });

  test('keeps a prompt that is only “good” or only a bracket', () => {
    expect(promptImageSearch('good ')).toBe('good');
    expect(promptImageSearch('(plural)')).toBe('(plural)');
  });

  test('is blank for a blank prompt', () => {
    expect(promptImageSearch(' ')).toBe('');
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
