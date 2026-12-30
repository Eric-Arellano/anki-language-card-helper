import { describe, expect, test } from 'vitest';
import {
  searchByFieldContainingKey,
  searchByFieldEquals,
  searchByFieldHavingPhrase,
  searchByNoteIds,
  searchByNoteType,
  searchForAny,
} from './search.ts';

describe('searchByNoteType', () => {
  test('quotes a name with spaces', () => {
    expect(searchByNoteType('Basic (and reversed card)')).toBe('"note:Basic (and reversed card)"');
  });

  test('escapes the characters special inside quotes', () => {
    expect(searchByNoteType('a\\b"c*d_e')).toBe('"note:a\\\\b\\"c\\*d\\_e"');
  });
});

describe('searchByFieldHavingPhrase', () => {
  test('searches for the phrase between word edges', () => {
    expect(searchByFieldHavingPhrase('Meanings', 'car')).toBe(String.raw`"Meanings:re:\bcar\b"`);
  });

  test('lets any spaces or `&nbsp;` part its words', () => {
    expect(searchByFieldHavingPhrase('Meanings', 'to  go')).toBe(
      String.raw`"Meanings:re:\bto(\s|&nbsp;)+go\b"`,
    );
  });

  test('escapes what is special to a regex, and a quote', () => {
    expect(searchByFieldHavingPhrase('Meanings', 'e.g. (a|b)*"\\')).toBe(
      String.raw`"Meanings:re:\be\.g\.(\s|&nbsp;)+\(a\|b\)\*\"\\\b"`,
    );
  });

  test('escapes a field name as any search does', () => {
    expect(searchByFieldHavingPhrase('My_field', 'car')).toBe(String.raw`"My\_field:re:\bcar\b"`);
  });
});

describe('searchByFieldContainingKey', () => {
  test('searches for the key anywhere in the field', () => {
    expect(searchByFieldContainingKey('Word', 'כלב')).toBe('"Word:*כלב*"');
  });

  test('lets a space match any gap', () => {
    expect(searchByFieldContainingKey('Word', 'בית ספר')).toBe('"Word:*בית*ספר*"');
  });

  test('lets geresh and gershayim match any one character', () => {
    expect(searchByFieldContainingKey('Word', 'ג׳ירפה')).toBe('"Word:*ג_ירפה*"');
    expect(searchByFieldContainingKey('Word', 'צה״ל')).toBe('"Word:*צה_ל*"');
  });

  test('escapes the characters special inside quotes', () => {
    expect(searchByFieldContainingKey('My_field', 'a*b"c\\d_e')).toBe(
      '"My\\_field:*a\\*b\\"c\\\\d\\_e*"',
    );
  });
});

describe('searchByFieldEquals', () => {
  test('searches for the whole field', () => {
    expect(searchByFieldEquals('Root', 'ד־ב־ר')).toBe('"Root:ד־ב־ר"');
  });

  test('escapes the characters special inside quotes', () => {
    expect(searchByFieldEquals('My_field', 'a*b"c')).toBe('"My\\_field:a\\*b\\"c"');
  });
});

describe('searchByNoteIds', () => {
  test('joins ids with commas', () => {
    expect(searchByNoteIds([1751686072898, 1751714132957])).toBe('nid:1751686072898,1751714132957');
  });
});

describe('searchForAny', () => {
  test('joins terms with OR, grouped', () => {
    expect(searchForAny(['"a"', '"b"'])).toBe('("a" OR "b")');
  });

  describe('for one term', () => {
    test('leaves it as it is', () => {
      expect(searchForAny(['"a"'])).toBe('"a"');
    });
  });
});
