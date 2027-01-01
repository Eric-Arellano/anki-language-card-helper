import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import { localIndex } from '@anki-hebrew/dictionary/testing/local-index.ts';
import type { DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type Homograph, type HomographSearch, homographsOf } from './homographs.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function lookupOf(word: string): Promise<DictionaryLookup> {
  return lookUp(word, localIndex(index));
}

async function search(
  word: string,
  wordPointed: string,
  partOfSpeech: PartOfSpeech,
  meanings: string[] = [],
): Promise<HomographSearch> {
  return homographsOf(await lookupOf(word), { word, wordPointed, partOfSpeech, meanings });
}

async function homographs(...note: Parameters<typeof search>): Promise<Homograph[]> {
  return (await search(...note)).homographs;
}

async function readings(...note: Parameters<typeof homographs>): Promise<string[]> {
  return (await homographs(...note)).map(({ pointed }) => pointed);
}

describe('homographsOf', () => {
  test('lists the entries with the same spelling and other niqqud', async () => {
    expect(await homographs('ספר', 'סֵפֶר', 'noun')).toEqual([
      { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
      { pointed: 'סָפַר', form: 'past for he', partOfSpeech: 'verb', definitions: ['to count'] },
      { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
    ]);
  });

  test('compares the niqqud after NFC', async () => {
    // סַפָּר with its dagesh before its qamats, the order NFC reverses.
    const barber = 'ס\u05B7פ\u05BC\u05B8ר';
    expect(await readings('ספר', barber, 'noun')).toEqual(['סֵפֶר', 'סָפַר', 'סְפָר']);
  });

  describe('when the note points its word another way than the dictionary', () => {
    test.each([
      ['with a meteg', 'ספר', 'סֵ\u05BDפֶר', 'noun', ['סַפָּר', 'סָפַר', 'סְפָר']],
      ['without its vowel letter', 'גדול', 'גָּדֹל', 'adjective', []],
    ] as const)(
      'leaves out its own entry, pointed %s',
      async (_, word, wordPointed, partOfSpeech, others) => {
        expect(await readings(word, wordPointed, partOfSpeech)).toEqual(others);
      },
    );
  });

  describe('when another entry is pointed like the note’s own', () => {
    test('leaves out every such entry when none has the note’s part of speech', async () => {
      expect(await readings('שנה', 'שָׁנָה', 'noun')).toContain('שָׁנָה');
      expect(await readings('שנה', 'שָׁנָה', 'other')).not.toContain('שָׁנָה');
    });
  });

  describe('when the note’s own word has another part of speech pointed alike', () => {
    test('leaves it out, and gives both parts of speech as the word’s own', async () => {
      expect(await search('תדיר', 'תָּדִיר', 'adjective')).toEqual({
        ownPartsOfSpeech: ['adverb', 'adjective'],
        homographs: [],
      });
    });
  });

  describe('when another word of another part of speech is pointed alike', () => {
    test('lists it, and leaves its part of speech out of the word’s own', async () => {
      const { ownPartsOfSpeech, homographs } = await search('שנה', 'שָׁנָה', 'noun');
      expect(homographs).toContainEqual(
        expect.objectContaining({ pointed: 'שָׁנָה', partOfSpeech: 'verb' }),
      );
      expect(ownPartsOfSpeech).toEqual(['noun']);
    });
  });

  describe('when two words of its part of speech are pointed alike', () => {
    // “Trouble” and “co-wife”, both nouns.
    test('lists the one that the note’s English isn’t', async () => {
      const coWife = expect.objectContaining({
        definitions: ['co-wife, rival-wife, vexer'],
      });
      expect(await homographs('צרה', 'צָרָה', 'noun', ['trouble'])).toContainEqual(coWife);
      expect(await homographs('צרה', 'צָרָה', 'noun', ['co-wife'])).not.toContainEqual(coWife);
    });

    test('lists neither when the note’s English is neither', async () => {
      const found = await homographs('צרה', 'צָרָה', 'noun', ['hardship']);
      expect(found.map(({ partOfSpeech }) => partOfSpeech)).not.toContain('noun');
    });
  });

  describe('when another entry has an alternative spelling like the note’s word', () => {
    test('lists it by that spelling', async () => {
      expect(await homographs('פרה', 'פָּרָה', 'noun')).toContainEqual({
        pointed: 'פֶּרֶה',
        partOfSpeech: 'noun',
        definitions: ['wild ass (primarily Equus hemionus)', '(as a modifier) wild, untamed'],
      });
    });

    test('leaves it out when the spelling only leaves out a ו or י', async () => {
      expect((await lookupOf('חם')).candidates.map(({ pointed }) => pointed)).toEqual(['חֹם']);
      expect(await homographs('חם', 'חַם', 'adjective')).toEqual([]);
    });

    test('leaves it out when the note is pointed that way', async () => {
      expect(await readings('פרה', 'פֶּרֶה', 'noun')).toEqual(['פָּרָה']);
    });
  });

  describe('when the lookup reached an entry through its forms', () => {
    test('leaves it out', async () => {
      expect((await lookupOf('כלב')).candidates.map(({ pointed }) => pointed)).toContain('כַּלְבָּה');
      expect(await homographs('כלב', 'כֶּלֶב', 'noun')).toEqual([]);
    });

    test('leaves out a verb’s own entry, found by its infinitive', async () => {
      expect(await homographs('לדבר', 'לְדַבֵּר', 'verb')).toEqual([]);
    });
  });

  describe('for a verb’s infinitive', () => {
    test('lists the other verb whose infinitive has its spelling, by that infinitive', async () => {
      expect(await homographs('לפנות', 'לִפְנוֹת', 'verb')).toEqual([
        {
          pointed: 'לְפַנּוֹת',
          partOfSpeech: 'verb',
          definitions: ['(transitive) to clear (an area or space of someone or something)'],
        },
      ]);
      expect(await readings('לפנות', 'לְפַנּוֹת', 'verb')).toEqual(['לִפְנוֹת']);
    });

    test('leaves out a verb whose infinitive is spelled otherwise', async () => {
      expect((await lookupOf('לספר')).candidates.map(({ pointed }) => pointed)).toEqual(['סָפַר']);
      expect(await homographs('לספר', 'לְסַפֵּר', 'verb')).toEqual([]);
    });
  });

  describe('when another entry means the same as the note', () => {
    test('leaves it out', async () => {
      expect(await readings('ספר', 'סֵפֶר', 'noun', ['book', 'frontier'])).toEqual(['סַפָּר', 'סָפַר']);
    });
  });

  describe('when every definition of another entry is rare', () => {
    test('leaves it out', async () => {
      const verb = (await lookupOf('פרה')).candidates.find(
        ({ partOfSpeech }) => partOfSpeech === 'verb',
      );
      expect(verb?.definitions).toEqual([
        '(poetic, biblical) to bear fruit, be fruitful',
        '(figuratively, biblical) to procreate, multiply, increase',
      ]);
      expect(await readings('פרה', 'פָּרָה', 'noun')).toEqual(['פֶּרֶה']);
    });
  });

  describe('when another entry is a name', () => {
    test('leaves it out', async () => {
      // The month of Av.
      expect((await lookupOf('אב')).candidates).toContainEqual(
        expect.objectContaining({ pointed: 'אָב', wiktionaryPartOfSpeech: 'name' }),
      );
      expect(await readings('אב', 'אָב', 'noun')).not.toContain('אָב');
    });
  });

  describe('when another entry is a suffix', () => {
    test('leaves it out', async () => {
      expect((await lookupOf('ים')).candidates).toContainEqual(
        expect.objectContaining({ pointed: '־ִים', wiktionaryPartOfSpeech: 'suffix' }),
      );
      expect(await homographs('ים', 'יָם', 'noun')).toEqual([]);
    });
  });

  describe('for a verb’s present', () => {
    test('lists the verb by it', async () => {
      expect(await homographs('אוכל', 'אֹכֶל', 'noun', ['food'])).toContainEqual({
        pointed: 'אוֹכֵל',
        form: 'present for he',
        partOfSpeech: 'verb',
        definitions: ['to eat', 'to consume, to use up', 'to devour, to eat up'],
      });
    });

    test('leaves the verb out when the note’s word is read the same', async () => {
      expect(await readings('אוכל', 'אוֹכֵל', 'noun', ['eater'])).not.toContain('אוֹכֵל');
    });
  });

  describe('for a verb’s past for “she”', () => {
    test('lists the verb by it', async () => {
      expect(await homographs('שאלה', 'שְׁאֵלָה', 'noun', ['question'])).toEqual([
        {
          pointed: 'שָׁאֲלָה',
          form: 'past for she',
          partOfSpeech: 'verb',
          definitions: ['to ask (a question), to query', 'to borrow (an item)'],
        },
      ]);
    });

    test('lists a verb read the same as a noun', async () => {
      expect(await homographs('צרה', 'צָרָה', 'noun', ['trouble'])).toContainEqual({
        pointed: 'צָרָה',
        form: 'past for she',
        partOfSpeech: 'verb',
        definitions: ['to shape'],
      });
    });

    test('leaves out the note’s own verb', async () => {
      expect(await readings('שאלה', 'שָׁאֲלָה', 'verb')).toEqual(['שְׁאֵלָה']);
    });

    test('leaves out a verb that means the same as the note', async () => {
      expect(await homographs('ילדה', 'יַלְדָּה', 'noun', ['to give birth'])).toEqual([]);
    });
  });

  describe('without niqqud for the note', () => {
    test('finds its own entry by its English', async () => {
      expect(await readings('ספר', ' ', 'noun', ['barber'])).toEqual(['סֵפֶר', 'סָפַר', 'סְפָר']);
    });

    test('finds none when no entry has its English', async () => {
      expect(await homographs('ספר', ' ', 'noun', ['ledger'])).toEqual([]);
    });
  });

  describe('when the match is only possible', () => {
    test('finds none', async () => {
      expect(
        homographsOf(
          { ...(await lookupOf('ספר')), match: 'possible' },
          {
            word: 'ספר',
            wordPointed: 'סֵפֶר',
            partOfSpeech: 'noun',
            meanings: ['book'],
          },
        ),
      ).toEqual({ ownPartsOfSpeech: [], homographs: [] });
    });
  });
});
