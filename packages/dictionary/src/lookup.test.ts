import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { EntryQuery } from './entries.ts';
import { lookUp } from './lookup.ts';
import type { DictionaryPaths } from './paths.ts';
import { buildFixtureIndex } from './testing/dictionary-index.ts';
import { localIndex } from './testing/local-index.ts';
import type { DictionaryEntry } from './types.ts';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

function look(word: string, paths: DictionaryPaths = index) {
  return lookUp(word, localIndex(paths));
}

/** Each query looking `word` up asks the index, in order. */
async function queriesFor(word: string): Promise<EntryQuery[]> {
  const queries: EntryQuery[] = [];
  const queryEntries = localIndex(index);
  await lookUp(word, (query) => {
    queries.push(query);
    return queryEntries(query);
  });
  return queries;
}

async function pointedEntries(word: string): Promise<(string | undefined)[]> {
  return (await look(word)).entries.map((entry) => entry.pointed);
}

/** A fixture index changed by `change`, for data the fixture's real lines don't have. */
async function changedIndex(change: (db: DatabaseSync) => void) {
  const changed = await buildFixtureIndex();
  const db = new DatabaseSync(changed.index);
  change(db);
  db.close();
  return changed;
}

async function entry(word: string, pointed: string): Promise<DictionaryEntry> {
  const found = (await look(word)).entries.find((other) => other.pointed === pointed);
  if (found === undefined) throw new Error(`${word} found no ${pointed}`);
  return found;
}

describe('lookUp', () => {
  test('answers with every lemma of the word', async () => {
    expect(await look('כלב')).toEqual({
      match: 'exact',
      titleHasEntry: true,
      entries: [
        {
          id: expect.any(Number),
          title: 'כלב',
          pointed: 'כֶּלֶב',
          wiktionaryPartOfSpeech: 'noun',
          definitions: [
            'dog (the species Canis familiaris (sometimes designated Canis lupus familiaris), domesticated for thousands of years and of highly variable appearance because of human breeding)',
            '(derogatory) scoundrel, bitch',
          ],
          roots: [],
          alternatives: [],
          etymologyNumber: '1.1',
          partOfSpeech: 'noun',
          noun: {
            gender: { gender: 'm', pluralOnly: false },
            plurals: ['כְּלָבִים'],
            feminineSingulars: ['כַּלְבָּה'],
            // From כלבה's own entry.
            femininePlurals: ['כְּלָבוֹת'],
            feminineDefinitions: [{ feminine: 'כַּלְבָּה', definition: 'dog (female), bitch' }],
          },
        },
        // כלבה's entry, by its masculine form.
        expect.objectContaining({ pointed: 'כַּלְבָּה' }),
      ],
    });
  });

  describe('for a title with homographs', () => {
    test('lists each, in the dictionary’s order', async () => {
      expect(await pointedEntries('ספר')).toEqual(['סֵפֶר', 'סַפָּר', 'סָפַר', 'סְפָר']);
    });
  });

  describe('for pointed input', () => {
    test('looks up its letters', async () => {
      expect(await pointedEntries('סֵפֶר')).toEqual(await pointedEntries('ספר'));
    });
  });

  describe('for a plural', () => {
    test('follows a pointed form-of target only to the lemma pointed alike', async () => {
      // Not עַיִר, “donkey foal”, which is also titled עיר.
      expect(await pointedEntries('ערים')).toEqual(['עִיר']);
    });
  });

  describe('for a form with no entry of its own', () => {
    test('finds its lemma', async () => {
      expect(await pointedEntries('גדולות')).toEqual(['גָּדוֹל']);
    });
  });

  describe('for a form of an entry that itself points at another', () => {
    test('follows both to the lemma', async () => {
      const changed = await changedIndex((db) => {
        // שלחן is only a defective spelling, whose alt-of target is שולחן.
        db.exec(`UPDATE entries SET is_lemma = 0, facts = json_set(facts, '$.formOf', json('["שלחן"]'))
                 WHERE word = 'הרשאה'`);
      });
      expect((await look('הרשאה', changed)).entries.map((found) => found.pointed)).toEqual([
        'שֻׁלְחָן',
      ]);
      changed.remove();
    });
  });

  describe('for a spelling the dictionary lacks', () => {
    test('offers what it matches without ו and י as possible', async () => {
      const { match, entries } = await look('חיתולה');
      expect(match).toBe('possible');
      expect(entries.map((found) => found.pointed)).toEqual(['חֲתוּלָה', 'חֲתֻלָּה', 'חָתוּל']);
    });
  });

  describe('for a key many lemmas share', () => {
    test('lists only the first twelve', async () => {
      const changed = await changedIndex((db) => {
        db.exec(`INSERT INTO keys (key, defective_key, entry_id, is_title)
                 SELECT 'זזזז', 'זזזז', id, 0 FROM entries WHERE is_lemma = 1 LIMIT 13`);
      });
      expect((await look('זזזז', changed)).entries).toHaveLength(12);
      const { match, entries } = await look('זיזזז', changed);
      expect(match).toBe('possible');
      expect(entries).toHaveLength(12);
      changed.remove();
    });
  });

  describe('for a form-of target that leads back to itself', () => {
    test('stops following it', async () => {
      const changed = await changedIndex((db) => {
        db.exec(`UPDATE entries SET facts = json_set(facts, '$.formOf', json('["ערים"]'))
                 WHERE word = 'ערים'`);
      });
      expect((await look('ערים', changed)).entries.map((found) => found.pointed)).toEqual(['עִיר']);
      changed.remove();
    });
  });

  describe('for a pointed form-of target no entry is pointed like', () => {
    test('follows it to every entry with its title', async () => {
      const changed = await changedIndex((db) => {
        db.exec(`UPDATE entries SET facts = json_set(facts, '$.formOf', json('["עֵיר"]'))
                 WHERE word = 'ערים'`);
      });
      expect((await look('ערים', changed)).entries.map((found) => found.pointed)).toEqual([
        'עִיר',
        'עַיִר',
      ]);
      changed.remove();
    });
  });

  describe('for a word not in the dictionary', () => {
    test('finds nothing, and no Wiktionary entry', async () => {
      expect(await look('זזזז')).toEqual({
        match: 'possible',
        entries: [],
        titleHasEntry: false,
      });
    });
  });

  describe('for a blank word', () => {
    test('finds nothing', async () => {
      expect(await look(' ')).toEqual({
        match: 'exact',
        entries: [],
        titleHasEntry: false,
      });
    });
  });

  describe('for a word found only as another word’s form', () => {
    test('says Wiktionary has no entry titled with it', async () => {
      expect((await look('כלבים')).titleHasEntry).toBe(false);
    });
  });

  describe('for a noun', () => {
    test('takes the root from a category on another entry of its section, and of no other', async () => {
      // The category is on the construct form אַב.
      const { entries } = await look('אב');
      expect(entries.map(({ pointed, roots }) => [pointed, roots])).toEqual([
        ['אָב', ['א־ב־ב']],
        ['אָב', []],
        ['אֵב', ['א־ב־ב']],
      ]);
    });

    test('takes the feminine’s plural and definition only from the feminine that names it', async () => {
      // Not חֲתֻלּוֹת, the plural of חֲתֻלָּה, “swaddling band”.
      expect(await entry('חתול', 'חָתוּל')).toHaveProperty('noun', {
        gender: { gender: 'm', pluralOnly: false },
        plurals: ['חֲתוּלִים'],
        feminineSingulars: ['חֲתוּלָה'],
        femininePlurals: ['חֲתוּלוֹת'],
        feminineDefinitions: [{ feminine: 'חֲתוּלָה', definition: 'female cat' }],
      });
    });

    test('gives no definition of a feminine whose entries define it differently', async () => {
      const changed = await changedIndex((db) => {
        // Has חֲתֻלָּה, “swaddling band”, name חָתוּל as its masculine too.
        db.exec(`UPDATE entries SET facts = json_set(facts, '$.masculines', json('["חָתוּל"]'))
                 WHERE word = 'חתולה'`);
      });
      const chatul = (await look('חתול', changed)).entries.find((found) => found.title === 'חתול');
      expect(chatul).toHaveProperty('noun.feminineDefinitions', []);
      changed.remove();
    });

    test('gives a canonical form without niqqud no pointed spelling', async () => {
      expect((await look('שמים')).entries.map((found) => [found.title, found.pointed])).toEqual([
        ['שמים', undefined],
      ]);
    });

    test('without a pointed spelling of its own, takes nothing from the feminine’s entry', async () => {
      const changed = await changedIndex((db) => {
        db.exec("UPDATE entries SET pointed = NULL WHERE pointed = 'חָתוּל'");
      });
      const chatul = (await look('חתול', changed)).entries.find((found) => found.title === 'חתול');
      expect(chatul).toHaveProperty('noun', {
        gender: { gender: 'm', pluralOnly: false },
        plurals: ['חֲתוּלִים'],
        feminineSingulars: ['חֲתוּלָה'],
        femininePlurals: [],
        feminineDefinitions: [],
      });
      changed.remove();
    });

    test('gives both the plural and the dual of a noun with both', async () => {
      expect(await entry('כנף', 'כָּנָף')).toHaveProperty('noun.plurals', ['כְּנָפוֹת', 'כְּנָפַיִם']);
    });

    test('reads every gender its head template gives', async () => {
      expect(await entry('רוח', 'רוּחַ')).toHaveProperty('noun.gender', {
        gender: 'mf',
        pluralOnly: false,
      });
    });
  });

  describe('for a verb', () => {
    test('converts its binyan, and takes its forms and root from the conjugation', async () => {
      expect(await entry('דיבר', 'דִּבֵּר')).toEqual({
        id: expect.any(Number),
        title: 'דיבר',
        pointed: 'דִּבֵּר',
        wiktionaryPartOfSpeech: 'verb',
        definitions: ['to speak (say words)'],
        roots: ['ד־ב־ר'],
        alternatives: [],
        partOfSpeech: 'verb',
        verb: {
          binyan: "pi'el",
          infinitives: [{ pointed: 'לְדַבֵּר', unpointed: 'לדבר' }],
          presents: ['מְדַבֵּר'],
          futures: ['יְדַבֵּר'],
          femininePasts: ['דִּבְּרָה'],
          prepositions: [],
        },
      });
    });

    test('offers each infinitive and future the table lists', async () => {
      expect(await entry('חדר', 'חָדַר')).toHaveProperty('verb', {
        binyan: "pa'al",
        infinitives: [
          { pointed: 'לַחֲדֹר', unpointed: 'לחדור' },
          { pointed: 'לַחְדֹּר', unpointed: 'לחדור' },
        ],
        presents: ['חוֹדֵר'],
        futures: ['יַחֲדֹר', 'יַחְדֹּר'],
        femininePasts: ['חָדְרָה'],
        prepositions: [],
      });
    });

    test('takes no form from a cell holding two spellings, nor a preposition the deck lacks', async () => {
      expect(await entry('ניגש', 'נִגַּשׁ')).toHaveProperty('verb', {
        binyan: undefined,
        infinitives: [{ pointed: 'לָגֶשֶׁת', unpointed: 'לגשת' }],
        presents: [],
        futures: [],
        femininePasts: [],
        prepositions: [],
      });
    });

    test('prefers the head template’s infinitives', async () => {
      expect(await entry('אמר', 'אָמַר')).toHaveProperty('verb.infinitives', [
        { pointed: 'לוֹמַר', unpointed: 'לומר' },
        { pointed: 'לֵאמֹר', unpointed: 'לאמור' },
      ]);
    });

    test('gives no unpointed spelling for an infinitive with a doubled letter', async () => {
      expect(await entry('טייל', 'טִיֵּל')).toHaveProperty('verb.infinitives', [{ pointed: 'לְטַיֵּל' }]);
    });

    test('suggests the preposition its gloss names', async () => {
      expect(await entry('חיכה', 'חִכָּה')).toHaveProperty('verb.prepositions', ['ל']);
    });
  });

  describe('for an adjective', () => {
    test('takes its feminine and each plural', async () => {
      expect(await entry('ישראלי', 'יִשְׂרְאֵלִי')).toHaveProperty('adjective', {
        feminineSingulars: ['יִשְׂרְאֵלִית'],
        masculinePlurals: ['יִשְׂרְאֵלִים', 'יִשְׂרְאֵלִיִּים'],
        femininePlurals: ['יִשְׂרְאֵלִיּוֹת'],
      });
    });
  });

  describe('for a preposition', () => {
    test('finds it without its maqaf, which the title keeps, and keeps Wiktionary’s label', async () => {
      expect((await look('חוץ מ')).entries).toEqual([
        {
          id: expect.any(Number),
          title: 'חוץ מ־',
          pointed: 'חוּץ מִ־',
          wiktionaryPartOfSpeech: 'prep',
          definitions: ['Aside from, apart from, except for, not counting.'],
          roots: [],
          alternatives: [],
          partOfSpeech: 'preposition',
        },
      ]);
    });
  });

  describe('asking the index', () => {
    test('asks for a noun’s feminine after the noun', async () => {
      expect(await queriesFor('חתול')).toEqual([
        { lookupKeys: ['חתול'] },
        { lookupKeys: ['חתולה'] },
      ]);
    });

    test('asks for a form-of target after the form', async () => {
      expect(await queriesFor('ערים')).toEqual([{ lookupKeys: ['ערים'] }, { lookupKeys: ['עיר'] }]);
    });

    test('asks by the defective key only once nothing matches exactly', async () => {
      expect(await queriesFor('חיתולה')).toEqual([
        { lookupKeys: ['חיתולה'] },
        { defectiveKeys: ['חתלה'] },
        { lookupKeys: ['חתולה'] },
      ]);
    });

    test('asks nothing more for an adjective', async () => {
      expect(await queriesFor('ישראלי')).toEqual([{ lookupKeys: ['ישראלי'] }]);
    });
  });
});
