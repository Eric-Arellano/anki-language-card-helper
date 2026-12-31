import { describe, expect, test } from 'vitest';
import { englishPlural, englishSingulars } from './english-plural.ts';

describe('englishPlural', () => {
  test.each([
    ['table', 'tables'],
    ['box', 'boxes'],
    ['church', 'churches'],
    ['city', 'cities'],
    ['day', 'days'],
    ['woman', 'women'],
    ['policeman', 'policemen'],
    ['human', 'humans'],
    ['knife', 'knives'],
    ['fish', 'fish'],
    ['Child', 'Children'],
    ['a door', 'doors'],
    ['A side.', 'sides'],
    ['school bus', 'school buses'],
    ['piece of cake', 'pieces of cake'],
  ])('makes %s %s', (meaning, plural) => {
    expect(englishPlural(meaning)).toBe(plural);
  });

  describe('for several synonyms', () => {
    test.each([
      [' table, desk, ', 'tables'],
      ['path/journey', 'paths'],
      ['table (piece of furniture), desk', 'tables (piece of furniture)'],
      ['infant, baby (male)', 'infants (male)'],
    ])('makes the first of %j plural, with the brackets', (meaning, plural) => {
      expect(englishPlural(meaning)).toBe(plural);
    });
  });

  describe('for a meaning with brackets', () => {
    test.each([
      ['car (formal register)', 'cars (formal register)'],
      ['basil (a plant (Ocimum basilicum))', 'basils (a plant (Ocimum basilicum))'],
      ['(semantics) word', 'words (semantics)'],
      ['(semantics)', '(semantics)'],
    ])('leaves the brackets of %j alone', (meaning, plural) => {
      expect(englishPlural(meaning)).toBe(plural);
    });
  });
});

describe('englishSingulars', () => {
  test.each<[string, string[]]>([
    ['shoes', ['shoe']],
    ['teeth', ['tooth']],
    ['women', ['woman']],
    ['policemen', ['policeman']],
    // “citie” and “buse” are no words, so they find nothing.
    ['cities', ['citie', 'city']],
    ['buses', ['buse', 'bus']],
    ['glass', []],
    ['fish', []],
    ['dog', []],
  ])('of %s are %j', (word, singulars) => {
    expect(englishSingulars(word)).toEqual(singulars);
  });
});
