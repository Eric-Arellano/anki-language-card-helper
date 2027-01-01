import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import type { OfferedLine } from '../meanings/line.ts';
import { draftFromNote } from '../note/from-note.ts';
import { NO_CHOICES, prefillBlanks, prefillDraft } from './prefill.ts';

const kelev = realEntry('כלב', 'noun');
const shulchan = realEntry('שולחן', 'noun');
const diber = realEntry('דיבר', 'verb');
const tiyel = realEntry('טייל', 'verb');
const gadol = realEntry('גדול', 'adjective');

const kelevNoun = {
  gender: 'm',
  pluralOnly: false,
  plural: 'כְּלָבִים',
  feminine: 'כַּלְבָּה',
  femininePlural: 'כְּלָבוֹת',
} as const;

// What the learner typed before picking.
const typed: CardInputsDraft = {
  ...emptyInputsDraft(),
  word: 'כלבים',
  meanings: [{ english: 'dog' }],
};

/** A definition's line, offered beside a meaning the card already has. */
function offered(definition: string): OfferedLine {
  return { english: definition, key: definition, definitions: [definition], onCard: 'no' };
}

/** A definition's line on a card that had no meaning yet. */
function started(definition: string): OfferedLine {
  return { ...offered(definition), onCard: 'started' };
}

describe('prefillDraft', () => {
  describe('for a noun', () => {
    test('fills the word, its gender and its forms, and keeps the meaning', () => {
      expect(prefillDraft(typed, kelev)).toEqual({
        draft: {
          word: 'כלב',
          wordPointed: 'כֶּלֶב',
          meanings: [{ english: 'dog' }, ...kelev.definitions.map(offered)],
          partOfSpeech: 'noun',
          root: '',
          noun: kelevNoun,
          verb: typed.verb,
          adjective: typed.adjective,
        },
        choices: NO_CHOICES,
      });
    });

    describe('with two plurals', () => {
      test('leaves the plural blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, realEntry('כנף', 'noun'));
        expect(draft.noun.plural).toBe('');
        expect(choices).toEqual({ ...NO_CHOICES, noun: { plural: ['כְּנָפוֹת', 'כְּנָפַיִם'] } });
      });
    });

    describe('with a root', () => {
      test('fills it', () => {
        expect(prefillDraft(typed, shulchan).draft.root).toBe('ש־ל־ח');
      });
    });

    describe('with two roots, like a blend', () => {
      test('leaves the root blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, realEntry('רמקול', 'noun'));
        expect(draft.root).toBe('');
        expect(choices).toEqual({ ...NO_CHOICES, root: ['ק־ו־ל', 'ר־ו־ם'] });
      });
    });

    describe('without a root', () => {
      test('clears the root typed before', () => {
        expect(prefillDraft({ ...typed, root: 'כ־ל־ב' }, kelev).draft.root).toBe('');
      });
    });

    describe('without a gender the deck has', () => {
      test('leaves the gender unchosen and the forms blank', () => {
        expect(
          prefillDraft(typed, {
            ...kelev,
            noun: {
              gender: undefined,
              plurals: [],
              feminineSingulars: [],
              femininePlurals: [],
              feminineDefinitions: [],
            },
          }).draft.noun,
        ).toEqual({
          gender: undefined,
          pluralOnly: false,
          plural: '',
          feminine: '',
          femininePlural: '',
        });
      });
    });

    describe('that is only plural', () => {
      test('checks only plural', () => {
        expect(prefillDraft(typed, realEntry('מים', 'noun')).draft.noun).toEqual({
          gender: 'm',
          pluralOnly: true,
          plural: '',
          feminine: '',
          femininePlural: '',
        });
      });
    });

    describe('with two feminines and two feminine plurals', () => {
      test('leaves both blank and offers each pair', () => {
        const feminineSingulars = ['חֲתוּלָה', 'חֲתֻלָּה'];
        const femininePlurals = ['חֲתוּלוֹת', 'חֲתֻלּוֹת'];
        const { draft, choices } = prefillDraft(typed, {
          ...kelev,
          noun: { ...kelev.noun, feminineSingulars, femininePlurals },
        });
        expect([draft.noun.feminine, draft.noun.femininePlural]).toEqual(['', '']);
        expect(choices).toEqual({
          ...NO_CHOICES,
          noun: { feminine: feminineSingulars, femininePlural: femininePlurals },
        });
      });
    });

    describe('without a pointed spelling', () => {
      test('leaves the pointed word blank', () => {
        expect(prefillDraft(typed, { ...kelev, pointed: undefined }).draft.wordPointed).toBe('');
      });
    });
  });

  describe('for a verb', () => {
    test('fills the infinitive, binyan, forms and root, and keeps the prepositions chosen', () => {
      const draft = {
        ...typed,
        meanings: [{ english: 'to speak', preposition: 'עם' as const }],
      };
      expect(prefillDraft(draft, diber)).toEqual({
        draft: {
          ...draft,
          meanings: [...draft.meanings, offered('to speak (say words)')],
          word: 'לדבר',
          wordPointed: 'לְדַבֵּר',
          partOfSpeech: 'verb',
          root: 'ד־ב־ר',
          verb: {
            binyan: "pi'el",
            pastPointed: 'דִּבֵּר',
            pastUnpointed: 'דיבר',
            present: 'מְדַבֵּר',
            future: 'יְדַבֵּר',
          },
        },
        choices: NO_CHOICES,
      });
    });

    describe('with two infinitives', () => {
      test('leaves both spellings blank and offers both infinitives', () => {
        const { draft, choices } = prefillDraft(typed, realEntry('חדר', 'verb'));
        expect([draft.word, draft.wordPointed]).toEqual(['', '']);
        expect(choices.infinitives).toEqual([
          { pointed: 'לַחֲדֹר', unpointed: 'לחדור' },
          { pointed: 'לַחְדֹּר', unpointed: 'לחדור' },
        ]);
      });
    });

    describe('without an infinitive the dictionary gives', () => {
      test('leaves both spellings blank, and fills the past', () => {
        const { draft } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, infinitives: [] },
        });
        expect([draft.word, draft.wordPointed, draft.verb.pastUnpointed]).toEqual(['', '', 'דיבר']);
      });
    });

    describe("in pu'al, which has no infinitive", () => {
      test('fills the word with its past, and no second past', () => {
        expect(prefillDraft(typed, realEntry('דובר', 'verb'))).toEqual({
          draft: {
            ...typed,
            meanings: [...typed.meanings, offered('to be spoken')],
            word: 'דובר',
            wordPointed: 'דֻּבַּר',
            partOfSpeech: 'verb',
            root: 'ד־ב־ר',
            verb: {
              binyan: "pu'al",
              pastPointed: 'דֻּבַּר',
              pastUnpointed: '',
              present: 'מְדֻבָּר',
              future: 'יְדֻבַּר',
            },
          },
          choices: NO_CHOICES,
        });
      });
    });

    describe('with an infinitive the dictionary gives only pointed', () => {
      test('leaves the unpointed word blank', () => {
        const { draft } = prefillDraft(typed, tiyel);
        expect([draft.word, draft.wordPointed]).toEqual(['', 'לְטַיֵּל']);
      });

      test('keeps the spelling typed, if it is this infinitive', () => {
        const { draft } = prefillDraft({ ...typed, word: 'לטייל ' }, tiyel);
        expect([draft.word, draft.wordPointed]).toEqual(['לטייל', 'לְטַיֵּל']);
      });
    });

    describe('with a binyan the deck lacks', () => {
      test('unchooses the binyan chosen', () => {
        const draft = { ...typed, verb: { ...typed.verb, binyan: "pi'el" as const } };
        expect(
          prefillDraft(draft, { ...diber, verb: { ...diber.verb, binyan: undefined } }).draft.verb
            .binyan,
        ).toBeUndefined();
      });
    });

    describe('with two presents and two futures', () => {
      test('leaves each blank and offers both', () => {
        const presents = ['מֵנִיחַ', 'מַנִּיחַ'];
        const futures = ['יָנִיחַ', 'יַנִּיחַ'];
        const { draft, choices } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, presents, futures },
        });
        expect(draft.verb).toEqual({
          binyan: "pi'el",
          pastPointed: 'דִּבֵּר',
          pastUnpointed: 'דיבר',
          present: '',
          future: '',
        });
        expect(choices).toEqual({ ...NO_CHOICES, verb: { present: presents, future: futures } });
      });
    });

    describe('without a pointed lemma or a conjugation table', () => {
      test('leaves every form blank', () => {
        const { draft } = prefillDraft(typed, {
          ...diber,
          pointed: undefined,
          verb: { ...diber.verb, presents: [], futures: [] },
        });
        expect(draft.verb).toEqual({
          binyan: "pi'el",
          pastPointed: '',
          pastUnpointed: 'דיבר',
          present: '',
          future: '',
        });
      });
    });

    describe('with two roots', () => {
      test('leaves the root blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, { ...diber, roots: ['ד־ב־ר', 'ד־ב־ב'] });
        expect(draft.root).toBe('');
        expect(choices).toEqual({ ...NO_CHOICES, root: ['ד־ב־ר', 'ד־ב־ב'] });
      });
    });
  });

  describe('for an adjective', () => {
    test('fills the word and its forms, and keeps the meaning', () => {
      expect(prefillDraft(typed, gadol)).toEqual({
        draft: {
          ...typed,
          meanings: [...typed.meanings, offered('big, large'), offered('great, important')],
          word: 'גדול',
          wordPointed: 'גָּדוֹל',
          partOfSpeech: 'adjective',
          root: 'ג־ד־ל',
          adjective: {
            feminine: 'גְּדוֹלָה',
            masculinePlural: 'גְּדוֹלִים',
            femininePlural: 'גְּדוֹלוֹת',
          },
        },
        choices: NO_CHOICES,
      });
    });

    describe('with two masculine plurals', () => {
      test('leaves that form blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, realEntry('ישראלי', 'adjective'));
        expect(draft.adjective.masculinePlural).toBe('');
        expect(choices).toEqual({
          ...NO_CHOICES,
          adjective: { masculinePlural: ['יִשְׂרְאֵלִים', 'יִשְׂרְאֵלִיִּים'] },
        });
      });
    });

    describe('with two roots', () => {
      test('leaves the root blank and offers both', () => {
        const roots = ['ג־ד־ל', 'ג־ד־ד'];
        const { draft, choices } = prefillDraft(typed, { ...gadol, roots });
        expect(draft.root).toBe('');
        expect(choices).toEqual({ ...NO_CHOICES, root: roots });
      });
    });

    describe('without forms', () => {
      test('leaves them blank', () => {
        expect(
          prefillDraft(typed, {
            ...gadol,
            adjective: { feminineSingulars: [], masculinePlurals: [], femininePlurals: [] },
          }).draft.adjective,
        ).toEqual({ feminine: '', masculinePlural: '', femininePlural: '' });
      });
    });
  });

  describe('with one definition', () => {
    test('starts it on the card in place of the blank meaning', () => {
      const blank = { ...typed, meanings: [{ english: ' ' }] };
      expect(prefillDraft(blank, shulchan).draft.meanings).toEqual([
        started('table (piece of furniture), desk'),
      ]);
    });

    test('offers it, off the card, beside a meaning typed before', () => {
      const ownWords = { ...typed, meanings: [{ english: '' }, { english: 'desk' }] };
      expect(prefillDraft(ownWords, shulchan).draft.meanings).toEqual([
        { english: 'desk' },
        offered('table (piece of furniture), desk'),
      ]);
    });

    test("keeps a blank verb meaning's preposition", () => {
      const blank = { ...typed, meanings: [{ english: '', preposition: 'על' as const }] };
      expect(prefillDraft(blank, diber).draft.meanings).toEqual([
        { ...started('to speak (say words)'), preposition: 'על' },
      ]);
    });
  });

  describe('for another part of speech', () => {
    test.each([
      ['name', 'other', 'כלב', 'כָּלֵב'],
      ['adv', 'adverb', 'מהר', 'מַהֵר'],
      ['prep', 'preposition', 'חוץ מ־', 'חוּץ מִ־'],
      ['intj', 'phrase', 'תודה', 'תּוֹדָה'],
    ] as const)(
      'fills only the word of a %s, as %s',
      (wiktionaryPartOfSpeech, partOfSpeech, title, pointed) => {
        expect(
          prefillDraft(typed, {
            id: 2,
            title,
            pointed,
            wiktionaryPartOfSpeech,
            definitions: [],
            roots: [],
            alternatives: [],
            partOfSpeech,
          }),
        ).toEqual({
          draft: { ...typed, word: title, wordPointed: pointed, partOfSpeech },
          choices: NO_CHOICES,
        });
      },
    );
  });
});

describe('prefillBlanks', () => {
  // The deck's כלב note, which holds every form the entry gives but no part of speech.
  const held = draftFromNote(realNote('כלב')).inputs;
  const meanings = [...held.meanings, ...kelev.definitions.map(offered)];

  test('fills only what the note leaves blank', () => {
    const blankPlural = { ...held, noun: { ...held.noun, plural: ' ' } };
    expect(prefillBlanks(blankPlural, kelev)).toEqual({
      draft: { ...held, partOfSpeech: 'noun', meanings },
      choices: NO_CHOICES,
    });
  });

  test("keeps what the note holds, offering the entry's value where it differs", () => {
    const oldFormat = { ...held, wordPointed: '(ms) כֶּלֶב', root: 'כ־ל־ב' };
    expect(prefillBlanks(oldFormat, kelev)).toEqual({
      draft: { ...oldFormat, partOfSpeech: 'noun', meanings },
      choices: { ...NO_CHOICES, wordPointed: ['כֶּלֶב'] },
    });
  });

  test('offers nothing for niqqud that differs only before NFC', () => {
    // כֶּלֶב with its dagesh before its segol, the order NFC reverses.
    const unnormalized = { ...held, wordPointed: 'כ\u05BC\u05B6ל\u05B6ב' };
    expect(unnormalized.wordPointed).not.toBe('כֶּלֶב');
    expect(prefillBlanks(unnormalized, kelev).choices).toEqual(NO_CHOICES);
  });

  describe('for a noun that is only plural', () => {
    test('checks only plural with the gender, where the note has none', () => {
      const { noun } = prefillBlanks(emptyInputsDraft(), realEntry('מים', 'noun')).draft;
      expect([noun.gender, noun.pluralOnly]).toEqual(['m', true]);
    });
  });

  test("keeps the part of speech, gender and word the note holds, offering the entry's", () => {
    const note = {
      ...held,
      word: 'כלבים',
      partOfSpeech: 'adjective' as const,
      noun: { ...held.noun, gender: 'f' as const, pluralOnly: true },
    };
    expect(prefillBlanks(note, kelev)).toEqual({
      draft: { ...note, meanings },
      choices: { ...NO_CHOICES, word: ['כלב'], partOfSpeech: ['noun'], noun: { gender: ['m'] } },
    });
  });

  test("offers a noun's forms as a noun's only, to a note that is an adjective", () => {
    const note = {
      ...held,
      partOfSpeech: 'adjective' as const,
      noun: { ...held.noun, feminine: 'גְּדוֹלָה' },
      adjective: { ...held.adjective, feminine: 'גְּדוֹלָה' },
    };
    expect(prefillBlanks(note, kelev)).toEqual({
      draft: { ...note, meanings },
      choices: { ...NO_CHOICES, partOfSpeech: ['noun'], noun: { feminine: ['כַּלְבָּה'] } },
    });
  });

  test("keeps the note's meanings, offering a definition they lack", () => {
    const [dog, scoundrel] = kelev.definitions as [string, string];
    const note = { ...held, meanings: [{ english: scoundrel }] };
    expect(prefillBlanks(note, kelev).draft.meanings).toEqual([
      { english: scoundrel },
      offered(dog),
    ]);
  });

  test('fills the meaning a note leaves blank', () => {
    const blankMeaning = { ...held, meanings: [{ english: '' }] };
    expect(prefillBlanks(blankMeaning, kelev).draft.meanings).toEqual(
      kelev.definitions.map(started),
    );
  });

  describe('with two plurals', () => {
    test("keeps the note's plural and offers both", () => {
      const plurals = ['שָׁנִים', 'שָׁנוֹת'];
      const { draft, choices } = prefillBlanks(held, {
        ...kelev,
        noun: { ...kelev.noun, plurals },
      });
      expect(draft.noun.plural).toBe('כְּלָבִים');
      expect(choices).toEqual({ ...NO_CHOICES, noun: { plural: plurals } });
    });
  });

  describe('for a verb', () => {
    const note = { ...emptyInputsDraft(), word: 'לדבר', wordPointed: 'לְדַבֵּר' };

    test.each([
      ['word', { ...note, word: '' }],
      ['niqqud', { ...note, wordPointed: '' }],
    ])('fills the infinitive’s %s where the note leaves it blank', (_, blank) => {
      const { draft, choices } = prefillBlanks(blank, diber);
      expect([draft.word, draft.wordPointed]).toEqual(['לדבר', 'לְדַבֵּר']);
      expect(choices).toEqual(NO_CHOICES);
    });

    test('keeps another infinitive, offering the entry’s', () => {
      const other = { ...note, word: 'לומר', wordPointed: 'לוֹמַר' };
      const { draft, choices } = prefillBlanks(other, diber);
      expect([draft.word, draft.wordPointed]).toEqual(['לומר', 'לוֹמַר']);
      expect(choices).toEqual({ ...NO_CHOICES, infinitives: diber.verb.infinitives });
    });
  });

  describe('for a verb filed under its past', () => {
    test('keeps the word, and offers the infinitive', () => {
      const past = { ...emptyInputsDraft(), word: 'דיבר', wordPointed: 'דִּבֵּר' };
      const { draft, choices } = prefillBlanks(past, diber);
      expect([draft.word, draft.wordPointed, draft.verb.pastPointed]).toEqual([
        'דיבר',
        'דִּבֵּר',
        'דִּבֵּר',
      ]);
      expect(choices).toEqual({ ...NO_CHOICES, infinitives: diber.verb.infinitives });
    });

    test("keeps the note's past and binyan, offering the entry's", () => {
      const note = {
        ...emptyInputsDraft(),
        word: 'לדבר',
        verb: { ...emptyInputsDraft().verb, pastUnpointed: 'אמר', binyan: "pa'al" as const },
      };
      const { draft, choices } = prefillBlanks(note, diber);
      expect([draft.verb.pastUnpointed, draft.verb.binyan]).toEqual(['אמר', "pa'al"]);
      expect(choices.verb).toEqual({ pastUnpointed: ['דיבר'], binyan: ["pi'el"] });
    });
  });

  describe("in pu'al", () => {
    test("keeps the note's word, offering the entry's past as the word", () => {
      const note = { ...emptyInputsDraft(), word: 'דבר', wordPointed: 'דֻּבַּר' };
      const { draft, choices } = prefillBlanks(note, realEntry('דובר', 'verb'));
      expect([draft.word, draft.wordPointed]).toEqual(['דבר', 'דֻּבַּר']);
      expect(choices).toEqual({ ...NO_CHOICES, word: ['דובר'] });
    });
  });
});
