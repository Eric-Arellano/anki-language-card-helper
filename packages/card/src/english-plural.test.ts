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
    ['school bus', 'school buses'],
    ['piece of cake', 'pieces of cake'],
    ['mother-in-law', 'mothers-in-law'],
  ])('makes %s %s', (meaning, plural) => {
    expect(englishPlural(meaning)).toBe(plural);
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
