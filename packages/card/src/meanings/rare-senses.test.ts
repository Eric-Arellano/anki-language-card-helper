import { describe, expect, test } from 'vitest';
import { isRareWord, startingMeanings } from './rare-senses.ts';

describe('startingMeanings', () => {
  // Wiktionary's, for רחוב, לקח, אבר, גשם, מוהל, רגל, חבר, הלך, אבל, בד, צען, ראש עיר, צרפת, גולם,
  // ארץ and גולן, and for טלגרף, a rare word.
  test.each<[string, boolean]>([
    ['(Biblical) open square, market', false],
    ['(archaic) to take as a wife', false],
    ['(literary) pinion, wing', false],
    ['(Medieval) body', false],
    ['(Mishnaic) sieve, searce', false],
    ['(Rabbinic Hebrew) pilgrimage, festival', false],
    ['(talmudic) to band up against', false],
    ['(hapax legomenon) traveler, nomad, wayfarer', false],
    ['(flowery) to bewail; to lament, to mourn', false],
    ['(obsolete) branch, bough, a wooden stick.', false],
    ['(by extension, poetic) to wander', false],
    ['(uncommon, chiefly Ashkenazi) A mayor.', false],
    ['(rare) To telegraph, to wire, to send a telegraph (to).', false],
    ['(Medieval, Modern Israeli) France', true],
    ['(colloquial) a fool, a clod, an oaf, an awkward person', true],
    ['(formal)Earth', true],
    ['Golan (Biblical city)', true],
    ['to take (last or expend an amount of time)', true],
  ])('with “%s” beside an everyday meaning: %s', (meaning, expected) => {
    expect(startingMeanings(['street', meaning]).has(meaning)).toBe(expected);
  });

  test('is every meaning where all are rare', () => {
    const rare = ['(Biblical) darling, beloved', '(archaic) friend'];
    expect([...startingMeanings(rare)]).toEqual(rare);
  });
});

describe('isRareWord', () => {
  // Wiktionary's, for טלגרף and לקח.
  test.each<[string, string[], boolean]>([
    [
      'whose every meaning is rare',
      ['(rare) To telegraph, to wire, to send a telegraph (to).'],
      true,
    ],
    ['with an everyday meaning too', ['to take', '(archaic) to take as a wife'], false],
    ['that Wiktionary gives no meaning', [], false],
  ])('for a word %s', (_, meanings, expected) => {
    expect(isRareWord(meanings)).toBe(expected);
  });
});
