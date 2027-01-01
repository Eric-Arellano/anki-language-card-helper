import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { describe, expect, test } from 'vitest';
import type { HomographSearch } from './homographs.ts';
import {
  NO_READING_HINT,
  partsInReadingHint,
  readingHintParts,
  writeReadingHint,
} from './reading-hint.ts';

// Each search is what `homographsOf` answers from the whole dictionary.
function search(
  ownPartsOfSpeech: HomographSearch['ownPartsOfSpeech'],
  homographs: HomographSearch['homographs'],
): HomographSearch {
  return { ownPartsOfSpeech, homographs };
}

// דלק, “fuel”.
const fuel = search(
  ['noun'],
  [
    {
      pointed: 'דָּלַק',
      form: 'past for he',
      partOfSpeech: 'verb',
      definitions: ['to burn', 'to chase'],
    },
    { pointed: 'דָּלָק', partOfSpeech: 'noun', definitions: ['marten'] },
  ],
);

// ספר, “book”.
const book = search(
  ['noun'],
  [
    { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
    { pointed: 'סָפַר', form: 'past for he', partOfSpeech: 'verb', definitions: ['to count'] },
    { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
  ],
);

function fullHint(partOfSpeech: PartOfSpeech, found: HomographSearch): string {
  return writeReadingHint(readingHintParts(partOfSpeech, found));
}

describe('writeReadingHint', () => {
  describe('when the part of speech rules out every other reading', () => {
    test('names theirs', () => {
      // גשר, “bridge”.
      const bridge = search(
        ['noun'],
        [
          {
            pointed: 'גָּשַׁר',
            form: 'past for he',
            partOfSpeech: 'verb',
            definitions: ['to construct a bridge'],
          },
        ],
      );
      expect(fullHint('noun', bridge)).toBe('a noun, not a verb');
    });

    test('names each one’s', () => {
      // שקט, “quiet”.
      const quiet = search(
        ['adjective'],
        [
          {
            pointed: 'שָׁקַט',
            form: 'past for he',
            partOfSpeech: 'verb',
            definitions: ['rest, be in peace'],
          },
          {
            pointed: 'שֶׁקֶט',
            partOfSpeech: 'noun',
            definitions: ['serenity, rest', 'silence, quietness'],
          },
        ],
      );
      expect(fullHint('adjective', quiet)).toBe('an adjective, not a verb or a noun');
    });

    test('names one that several share once', () => {
      // ספר, “to count”.
      const count = search(
        ['verb'],
        [
          { pointed: 'סֵפֶר', partOfSpeech: 'noun', definitions: ['book', 'a writing'] },
          { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
          { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
        ],
      );
      expect(fullHint('verb', count)).toBe('a verb, not a noun');
    });
  });

  describe('when the part of speech rules out only some of them', () => {
    test('quotes the rest', () => {
      expect(fullHint('noun', book)).toBe('a noun, not “barber” or “border”');
    });
  });

  describe('when the part of speech rules out none of them', () => {
    test('leaves it unsaid', () => {
      // מלון, “hotel”.
      const hotel = search(
        ['noun'],
        [{ pointed: 'מֶלוֹן', partOfSpeech: 'noun', definitions: ['melon'] }],
      );
      expect(fullHint('noun', hotel)).toBe('not “melon”');
    });
  });

  describe('when the word itself is two parts of speech', () => {
    test('rules out neither', () => {
      // בז, “falcon”, under one etymology with the verb “to take spoil”.
      const falcon = search(
        ['noun', 'verb'],
        [
          {
            pointed: 'בָּז',
            form: 'past for he',
            partOfSpeech: 'verb',
            definitions: ['to despise, to loathe'],
          },
        ],
      );
      expect(fullHint('noun', falcon)).toBe('not “to despise”');
    });
  });

  describe('for a part of speech that a learner has no name for', () => {
    test('leaves the word’s own unsaid', () => {
      // פה, “here”.
      const here = search(
        ['adverb'],
        [{ pointed: 'פֶּה', partOfSpeech: 'noun', definitions: ['(anatomy) mouth'] }],
      );
      expect(fullHint('adverb', here)).toBe('not “mouth”');
    });

    test('quotes the other reading', () => {
      // פה, “mouth”.
      const mouth = search(
        ['noun'],
        [
          {
            pointed: 'פֹּה',
            partOfSpeech: 'adverb',
            definitions: ['here, this place, at this place, in this place'],
          },
        ],
      );
      expect(fullHint('noun', mouth)).toBe('not “here”');
    });
  });

  describe('when it quotes', () => {
    test('quotes every reading that it has to', () => {
      // שמה, “there”.
      const there = search(
        ['adverb'],
        [
          { pointed: 'שַׁמָּה', partOfSpeech: 'noun', definitions: ['waste, desolation'] },
          {
            pointed: 'שָׂמָה',
            form: 'past for she',
            partOfSpeech: 'verb',
            definitions: [
              'to put, place',
              'to turn on (music, television, radio, etc.)',
              'to put on, don (gloves)',
            ],
          },
          {
            pointed: 'שָׁמָה',
            form: 'past for she',
            partOfSpeech: 'verb',
            definitions: ['to assess, appraise: (determined value).'],
          },
          {
            pointed: 'שַׁמָּה',
            partOfSpeech: 'noun',
            definitions: ['empty area, emptiness, desolation, waste'],
          },
        ],
      );
      expect(fullHint('adverb', there)).toBe('not “waste”, “to put”, “to assess” or “empty area”');
    });

    test('quotes two readings with the same English once', () => {
      // חוקק, “to be legislated”.
      const beLegislated = search(
        ['verb'],
        [
          {
            pointed: 'חוֹקֵק',
            form: 'past for he',
            partOfSpeech: 'verb',
            definitions: ['to legislate'],
          },
          {
            pointed: 'חוֹקֵק',
            form: 'present for he',
            partOfSpeech: 'verb',
            definitions: ['to legislate', 'to engrave, to etch', 'to ingrain, imprint'],
          },
        ],
      );
      expect(fullHint('verb', beLegislated)).toBe('not “to legislate”');
    });

    test('passes over a definition that starts with too long a sense', () => {
      // שוק, “calf”.
      const calf = search(
        ['noun'],
        [
          {
            pointed: 'שׁוּק',
            partOfSpeech: 'noun',
            definitions: ['market in the broad sense of the word', 'souq, street market'],
          },
        ],
      );
      expect(fullHint('noun', calf)).toBe('not “souq”');
    });

    test('quotes a long sense whole, not the short end of its sentence', () => {
      // גמל, “camel”.
      const camel = search(
        ['noun'],
        [
          {
            pointed: 'גֶּמֶל',
            partOfSpeech: 'noun',
            definitions: [
              'an accumulated fund for a pension or retirement, or in case of a lay-off',
            ],
          },
        ],
      );
      expect(fullHint('noun', camel)).toBe('not “accumulated fund for a pension or retirement”');
    });

    test('passes over a sense with Hebrew in it, and quotes the first whole if none fits', () => {
      // מקשה, “field of watermelons”.
      const melonField = search(
        ['noun'],
        [
          {
            pointed: 'מַקְשֶׁה',
            partOfSpeech: 'noun',
            definitions: [
              'A person who asks a קושיה / קֻשְׁיָה (kushiyá, “a hard question”), a finder of a contradiction.',
            ],
          },
          {
            pointed: 'מִקְשֶׁה',
            partOfSpeech: 'noun',
            definitions: [
              'The meaning of this term is uncertain. Possibilities include: a type of haircut, hammered work.',
            ],
          },
          {
            pointed: 'מַקְשֶׁה',
            form: 'present for he',
            partOfSpeech: 'verb',
            definitions: ['to stiffen'],
          },
        ],
      );
      expect(fullHint('noun', melonField)).toBe(
        'a noun, not “finder of a contradiction” or “meaning of this term is uncertain. Possibilities include”',
      );
    });
  });
});

describe('readingHintParts', () => {
  function pointedInParts(partOfSpeech: PartOfSpeech, found: HomographSearch): string[][] {
    return readingHintParts(partOfSpeech, found).map(({ readings }) =>
      readings.map(({ pointed }) => pointed),
    );
  }

  test('finds none for a word with no other reading', () => {
    expect(readingHintParts('noun', search(['noun'], []))).toEqual([]);
  });

  test('gives each reading that the hint quotes a part of its own', () => {
    expect(pointedInParts('noun', book)).toEqual([['סַפָּר'], ['סָפַר'], ['סְפָר']]);
  });

  test('puts all that the part of speech rules out in one', () => {
    expect(pointedInParts('verb', { ...book, ownPartsOfSpeech: ['verb'] })).toEqual([
      ['סַפָּר', 'סְפָר'],
      ['סָפַר'],
    ]);
  });
});

describe('partsInReadingHint', () => {
  // Each hint, with whether it rules out each part.
  const hints: [string, HomographSearch, boolean[]][] = [
    ['a noun, not “marten”', fuel, [true, true]],
    ['a noun, not a verb', fuel, [true, false]],
    ['not “marten”', fuel, [false, true]],
    [NO_READING_HINT, fuel, [false, false]],
    ['a noun, not “barber” or “border”', book, [true, true, true]],
    ['not “barber” or “border”', book, [true, false, true]],
    ['a noun, not “barber”', book, [true, true, false]],
    ['a noun, not “border”', book, [false, true, true]],
    ['a noun, not a verb', book, [false, true, false]],
    ['not “barber”', book, [true, false, false]],
    ['not “border”', book, [false, false, true]],
    [NO_READING_HINT, book, [false, false, false]],
  ];

  test.each(hints)('reads back what writes %s', (hint, found, isRuledOut) => {
    const parts = readingHintParts('noun', found);
    const ruledOut = parts.filter((_, index) => isRuledOut[index]);
    expect(writeReadingHint(ruledOut)).toBe(hint);
    expect(partsInReadingHint(hint, parts)).toEqual(ruledOut);
  });

  test.each(['', 'קראתי ספר', 'a noun, not “barber” or “border”.'])(
    'finds none that the app would write as “%s”',
    (hint) => {
      expect(partsInReadingHint(hint, readingHintParts('noun', book))).toBeUndefined();
    },
  );
});
