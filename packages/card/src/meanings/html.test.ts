import { GOVERNED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { describe, expect, test } from 'vitest';
import {
  meaningsFromHtml,
  meaningsToAnkiFieldHtml,
  otherWordsFromHtml,
  replaceOtherWords,
} from './html.ts';
import type { Meaning } from './line.ts';

const CAR_HTML =
  'car<span class="other-words"><span class="plain"> (also </span><bdi lang="he">אוֹטוֹ</bdi>' +
  '<span class="plain">)</span></span>';

const LISHMOR_HTML =
  '1. to keep, save <span class="prep"><bdi lang="he">אֶת</bdi></span>' +
  '<br>2. to guard, look after <span class="prep"><bdi lang="he">עַל</bdi></span>';

describe('meaningsToAnkiFieldHtml', () => {
  describe('for a meaning with no preposition chosen', () => {
    test('writes the English alone, escaped', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'fish & chips' }])).toBe('fish &amp; chips');
    });
  });

  describe('for a meaning that takes a preposition', () => {
    test('ends it in a pill of the pointed preposition', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to help', preposition: 'ל' }])).toBe(
        'to help <span class="prep"><bdi lang="he">לְ־</bdi></span>',
      );
    });
  });

  describe('for a meaning that takes none', () => {
    test('ends it in an empty marker', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to go', preposition: 'none' }])).toBe(
        'to go<span class="no-prep"></span>',
      );
    });
  });

  describe('for several meanings', () => {
    test('numbers them, each with its own preposition', () => {
      expect(
        meaningsToAnkiFieldHtml([
          { english: 'to keep, save', preposition: 'את' },
          { english: 'to guard, look after', preposition: 'על' },
        ]),
      ).toBe(LISHMOR_HTML);
    });
  });

  describe('for a meaning that names the deck’s other words', () => {
    test('ends it in “also” and the word', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'car' }], new Map([['car', ['אוֹטוֹ']]]))).toBe(
        CAR_HTML,
      );
    });

    test('puts several after its preposition, joined by “or”', () => {
      expect(
        meaningsToAnkiFieldHtml(
          [{ english: 'to go', preposition: 'ל' }],
          new Map([['to go', ['לִנְסֹעַ', 'לָלֶכֶת']]]),
        ),
      ).toBe(
        'to go <span class="prep"><bdi lang="he">לְ־</bdi></span>' +
          '<span class="other-words"><span class="plain"> (also </span>' +
          '<bdi lang="he">לִנְסֹעַ</bdi> or <bdi lang="he">לָלֶכֶת</bdi>' +
          '<span class="plain">)</span></span>',
      );
    });
  });
});

describe('meaningsFromHtml', () => {
  test.each<[string, Meaning[]]>([
    [
      'several meanings',
      [
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to talk about', preposition: 'על' },
        { english: 'to speak', preposition: 'none' },
      ],
    ],
    [
      'a meaning with none beside one with nothing chosen',
      [{ english: 'to go', preposition: 'none' }, { english: 'to wait' }],
    ],
    ['English with its own parentheses', [{ english: '(computing) to save', preposition: 'את' }]],
  ])('reads back %s as composition wrote it', (_, meanings) => {
    const [first, ...rest] = meanings;
    if (first === undefined) throw new Error('No meanings');
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([first, ...rest]))).toStrictEqual(meanings);
  });

  test.each(GOVERNED_PREPOSITIONS)('reads back %s', (preposition) => {
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([{ english: 'x', preposition }]))).toEqual([
      { english: 'x', preposition },
    ]);
  });

  describe('with numbers that composition didn’t write', () => {
    test('leaves them in the English', () => {
      const html = '1. Kings<br>1. Samuel';
      expect(meaningsFromHtml(html)).toEqual([{ english: '1. Kings' }, { english: '1. Samuel' }]);
    });
  });

  describe('with a pill whose marks are in another order', () => {
    test('still reads its preposition', () => {
      // בּ then ְ, where NFC puts the sheva first.
      const html = 'to believe <span class="prep"><bdi lang="he">בְּ־</bdi></span>';
      expect(meaningsFromHtml(html)).toEqual([{ english: 'to believe', preposition: 'ב' }]);
    });
  });

  describe('with a pill no chip offers', () => {
    test('leaves it in the English, unchosen', () => {
      expect(
        meaningsFromHtml('to turn <span class="prep"><bdi lang="he">אֶל</bdi></span>'),
      ).toStrictEqual([{ english: 'to turn אֶל' }]);
    });
  });
});

describe('otherWordsFromHtml', () => {
  test('reads back what each meaning names, which its English leaves out', () => {
    const meanings: [Meaning, ...Meaning[]] = [
      { english: 'to go', preposition: 'ל' },
      { english: 'to leave', preposition: 'none' },
      { english: 'to walk' },
      { english: 'cafe' },
    ];
    const otherWords = new Map([
      ['to go', ['לִנְסֹעַ', 'לָבוֹא', 'לַחְזֹר']],
      ['to leave', ['לַעֲזֹב']],
      ['cafe', ['קפה & מאפה']],
    ]);
    const html = meaningsToAnkiFieldHtml(meanings, otherWords);
    expect(html).toContain('<bdi lang="he">קפה &amp; מאפה</bdi>');
    expect(otherWordsFromHtml(html)).toEqual(otherWords);
    expect(meaningsFromHtml(html)).toStrictEqual(meanings);
  });

  describe('when someone edited the names in Anki', () => {
    test('leaves them in the English', () => {
      const html = CAR_HTML.replace('</bdi>', '</bdi> (slang)');
      expect(otherWordsFromHtml(html)).toEqual(new Map());
      expect(meaningsFromHtml(html)).toStrictEqual([{ english: 'car (also אוֹטוֹ (slang))' }]);
    });
  });
});

describe('replaceOtherWords', () => {
  test('replaces the names, and keeps the rest', () => {
    expect(replaceOtherWords(CAR_HTML, new Map())).toBe('car');
    expect(replaceOtherWords('car', new Map([['car', ['אוֹטוֹ']]]))).toBe(CAR_HTML);
    expect(replaceOtherWords(LISHMOR_HTML, new Map())).toBe(LISHMOR_HTML);
  });

  test.each([
    { edit: 'bold', html: '<b>car</b>' },
    { edit: 'a line break', html: 'car<br>' },
    { edit: 'numbers from 2', html: '2. car<br>3. cart' },
    { edit: 'nothing left', html: '' },
  ])('refuses a field that someone edited in Anki: $edit', ({ html }) => {
    expect(replaceOtherWords(html, new Map([['car', ['אוֹטוֹ']]]))).toBeUndefined();
  });
});
