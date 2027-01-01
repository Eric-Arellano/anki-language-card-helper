import { describe, expect, test } from 'vitest';
import { changedFeminine } from './feminine.ts';

describe('changedFeminine', () => {
  test.each([
    ['כֶּלֶב', 'כַּלְבָּה'],
    // A final letter.
    ['מֶלֶךְ', 'מַלְכָּה'],
  ])('tells that the first vowel changes in %s → %s', (masculine, feminine) => {
    expect(changedFeminine({ masculine, feminine })).toBe('first-vowel');
  });

  test.each([
    ['דֹּב', 'דֻּבָּה'],
    ['אָדֹם', 'אֲדֻמָּה'],
    // Both vowels written with a ו.
    ['מָתוֹק', 'מְתוּקָה'],
  ])('tells that “o” becomes “u” in %s → %s', (masculine, feminine) => {
    expect(changedFeminine({ masculine, feminine })).toBe('o-to-u');
  });

  test.each([
    ['חָתוּל', 'חֲתוּלָה'],
    ['גָּדוֹל', 'גְּדוֹלָה'],
    // Both are “e”.
    ['שֶׁף', 'שֵׁפִית'],
    // The sheva is silent, so “e” still comes first.
    ['גֶּבֶר', 'גְּבֶרֶת'],
    // The ending replaces a ה.
    ['יָפֶה', 'יָפָה'],
    // Another word.
    ['בֶּן זוּג', 'בַּת זוּג'],
    ['אָב', 'אֵם'],
    ['כֶּלֶב', ''],
    ['', 'כַּלְבָּה'],
  ])('passes %s → %s', (masculine, feminine) => {
    expect(changedFeminine({ masculine, feminine })).toBeUndefined();
  });
});
