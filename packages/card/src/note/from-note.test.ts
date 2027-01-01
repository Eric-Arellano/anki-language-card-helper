import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { soundToAnkiField } from '@anki-hebrew/anki/media.ts';
import { realField, realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { type CardDraft, emptyCardDraft } from '../draft.ts';
import { type CardInputs, type CardInputsDraft, completeInputs, missingInputs } from '../inputs.ts';
import { blankTrickyForm, takesTrickyForms } from '../tricky-forms.ts';
import { composeFields } from './compose.ts';
import { draftFromNote } from './from-note.ts';
import { fieldsShownFor } from './shown-fields.ts';
import { noteFields, noteToSave } from './to-note.ts';

const blankNote = Object.fromEntries(fieldNames.map((name) => [name, '']));

function stored(filename: string) {
  return { kind: 'stored', filename } as const;
}

/** Every field the editor would save for `held` once loaded, with `change` made to its inputs. */
function saved(
  held: Record<string, string>,
  change: (inputs: CardInputsDraft) => CardInputsDraft = (inputs) => inputs,
): Record<string, string> {
  const draft = draftFromNote(held);
  const inputs = change(draft.inputs);
  if (completeInputs(inputs) === undefined) {
    throw new Error('The loaded note is missing a required input');
  }
  return noteToSave({ ...draft, inputs }, held).fieldsWith(new Map());
}

/** `inputs` saved as a new note, with what else `draft` holds, its media already stored. */
function savedNew(inputs: CardInputs, draft: Partial<CardDraft>): Record<string, string> {
  const { edits, trickyForms, media } = { ...emptyCardDraft(), ...draft };
  return noteFields({
    composed: composeFields(inputs),
    edits,
    shownFields: fieldsShownFor(inputs.partOfSpeech),
    trickyForms: takesTrickyForms(inputs.partOfSpeech) ? trickyForms : [],
    withVerbPast: inputs.partOfSpeech === 'verb' && 'pastUnpointed' in inputs.verb,
    media,
  });
}

function asNoun(inputs: CardInputsDraft): CardInputsDraft {
  return { ...inputs, partOfSpeech: 'noun' };
}

describe('draftFromNote', () => {
  describe('for the real note כלב', () => {
    test('fills every input, textarea and attachment', () => {
      expect(draftFromNote(realNote('כלב'))).toEqual({
        inputs: {
          ...emptyCardDraft().inputs,
          word: 'כלב',
          wordPointed: 'כֶּלֶב',
          meanings: [{ english: 'dog' }],
          noun: {
            gender: 'm',
            pluralOnly: false,
            plural: 'כְּלָבִים',
            feminine: 'כַּלְבָּה',
            femininePlural: 'כְּלָבוֹת',
          },
          // Every slot its labels fit, whatever the part of speech.
          adjective: { feminine: 'כַּלְבָּה', masculinePlural: 'כְּלָבִים', femininePlural: 'כְּלָבוֹת' },
        },
        edits: {
          readingHint: '',
          forms: 'f: כַּלְבָּה\nm.pl: כְּלָבִים\nf.pl: כְּלָבוֹת',
          comments: '',
        },
        trickyForms: [
          { prompt: 'female dog', answer: 'כַּלְבָּה', images: [stored('white-puppy.jpg')] },
          blankTrickyForm(),
        ],
        examples: emptyCardDraft().examples,
        media: {
          images: [stored('dog-on-a-beach.jpg')],
          audio: { word: stored('pronunciation_he_כלב.mp3'), verbPast: undefined },
        },
        unoffered: {},
      });
    });
  });

  describe.each(['כלב', 'חתול', 'דג'])('for the real noun %s, finished as a noun', (word) => {
    test('changes only its part of speech, and adds the answer with niqqud it predates', () => {
      const held = realNote(word);
      expect(changedFields(held, saved(held, asNoun))).toEqual({
        'Answer pointed': `${realField(word, 'Word pointed')} טוֹב`,
        'Part of speech': 'noun',
      });
    });
  });

  describe('for a real note with a labelled Word pointed', () => {
    const held = realNote('בית');

    test('loads it as the note holds it, on one line', () => {
      expect(draftFromNote(held).inputs.wordPointed).toBe('(ms) בַּיִת (mp) בָּתִּים');
    });

    test('leaves it out of the fields a save changes', () => {
      const finished = saved(held, (inputs) => ({
        ...asNoun(inputs),
        noun: { ...inputs.noun, gender: 'm' },
      }));
      expect(changedFields(held, finished)).toEqual({
        Answer: 'בית טוב',
        'Answer pointed': `${draftFromNote(held).inputs.wordPointed} טוֹב`,
        'Part of speech': 'noun',
        Gender: 'm',
      });
    });
  });

  describe('for a real note missing required inputs', () => {
    const loaded = draftFromNote(realNote('כרטיס'));

    test('loads what it holds', () => {
      expect(loaded.inputs).toEqual({
        ...emptyCardDraft().inputs,
        word: 'כרטיס',
        wordPointed: 'כַּרְטִיס',
      });
      expect(loaded.media.images).toHaveLength(2);
    });

    test('can’t be saved until they are filled', () => {
      expect(completeInputs(loaded.inputs)).toBeUndefined();
      expect(missingInputs(loaded.inputs)).toEqual(['meanings', 'partOfSpeech']);
    });
  });

  describe('for a real note with an example in another format, finished as a noun', () => {
    test('wraps the line whole and bolds the word, so the review shows the change', () => {
      const held = realNote('כרטיס');
      const finished = saved(held, (inputs) => ({
        ...inputs,
        meanings: [{ english: 'ticket' }],
        partOfSpeech: 'noun',
        noun: { ...inputs.noun, gender: 'm' },
      }));
      expect(changedFields(held, finished)).toEqual({
        Meanings: 'ticket',
        Answer: 'כרטיס טוב',
        'Answer pointed': 'כַּרְטִיס טוֹב',
        'Part of speech': 'noun',
        Gender: 'm',
        Examples: '<bdi lang="he"><b>כרטיס</b> רכבת (train ticket)</bdi>',
      });
    });
  });

  describe('for a real note with two images, finished as a noun', () => {
    test('changes only the inputs filled in', () => {
      const held = realNote('דרך');
      const finished = saved(held, (inputs) => ({
        ...inputs,
        meanings: [{ english: 'road' }],
        partOfSpeech: 'noun',
        noun: { ...inputs.noun, gender: 'f' },
      }));
      expect(changedFields(held, finished)).toEqual({
        Meanings: 'road',
        Answer: 'דרך טובה',
        'Answer pointed': `${realField('דרך', 'Word pointed')} טוֹבָה`,
        'Part of speech': 'noun',
        Gender: 'f',
      });
    });
  });

  describe('for each part of speech', () => {
    const word = {
      word: 'דבר',
      wordPointed: 'דָּבָר',
      meanings: [{ english: 'thing' }, { english: 'word & co' }],
    } as const;
    // A verb's lines each take a preposition, or none, after English that may hold its own
    // parentheses.
    const verbDefinitions = [
      { english: 'to talk with', preposition: 'עם' },
      { english: '(formal) to address & co', preposition: 'את' },
      { english: 'to speak', preposition: 'none' },
    ] as const;
    const images = [stored('c.png')];
    const media: CardDraft['media'] = {
      images: [stored('a.jpg'), stored('b.JPG')],
      audio: {
        word: stored('pronunciation_he_דבר.mp3'),
        verbPast: stored('pronunciation_he_דיבר.mp3'),
      },
    };

    const everyPartOfSpeech: CardInputs[] = [
      {
        ...word,
        partOfSpeech: 'noun',
        root: 'ד־ב־ר',
        noun: {
          pluralOnly: false,
          gender: 'm',
          plural: 'דְּבָרִים',
          feminine: 'x',
          femininePlural: '',
        },
      },
      {
        ...word,
        partOfSpeech: 'noun',
        root: '',
        noun: { pluralOnly: false, gender: 'mf', plural: 'דְּבָרִים' },
      },
      { ...word, partOfSpeech: 'noun', root: '', noun: { pluralOnly: true, gender: 'f' } },
      {
        ...word,
        partOfSpeech: 'verb',
        root: 'ד־ב־ר',
        meanings: verbDefinitions,
        verb: {
          binyan: "pi'el",
          pastPointed: 'דִּבֵּר',
          pastUnpointed: 'דיבר',
          present: 'מְדַבֵּר',
          future: '',
        },
      },
      {
        ...word,
        partOfSpeech: 'verb',
        root: '',
        meanings: [{ english: 'to go', preposition: 'none' }],
        verb: { binyan: "pa'al", pastPointed: '', pastUnpointed: 'הלך', present: '', future: 'x' },
      },
      {
        ...word,
        partOfSpeech: 'verb',
        root: '',
        meanings: [{ english: 'to be spoken', preposition: 'none' }],
        verb: { binyan: "pu'al", present: '', future: '' },
      },
      {
        ...word,
        partOfSpeech: 'adjective',
        root: '',
        adjective: { feminine: 'x', masculinePlural: 'y', femininePlural: 'z' },
      },
      { ...word, partOfSpeech: 'adverb' },
      { ...word, partOfSpeech: 'preposition', word: 'חוץ מ־' },
      { ...word, partOfSpeech: 'phrase' },
      { ...word, partOfSpeech: 'other' },
    ];

    test.each(everyPartOfSpeech)(
      'saves a $partOfSpeech it wrote, loaded again, unchanged',
      (inputs) => {
        const held = savedNew(inputs, {
          edits: { ...emptyCardDraft().edits, forms: 'f: x', comments: 'comment' },
          trickyForms: [
            { prompt: 'a <b>prompt</b>\nover lines', answer: 'דְּבָרִים', images },
            { prompt: 'things', answer: 'דְּבָרִים טוֹבִים', images: [stored('d.png')] },
          ],
          media,
        });
        expect(changedFields(held, saved(held))).toEqual({});
      },
    );

    // The one that has a past with niqqud can't go without its word's.
    test.each(
      everyPartOfSpeech.filter(
        (inputs) => !('verb' in inputs && 'pastPointed' in inputs.verb && inputs.verb.pastPointed),
      ),
    )('saves a $partOfSpeech without niqqud, loaded again, unchanged', (inputs) => {
      const held = savedNew(
        { ...inputs, wordPointed: '' },
        { trickyForms: [{ ...blankTrickyForm(), images }, blankTrickyForm()], media },
      );
      expect(held['Answer pointed']).toBe('');
      expect(changedFields(held, saved(held))).toEqual({});
    });
  });

  describe('with a value no chip offers', () => {
    test('leaves the input unchosen, and names what the note holds', () => {
      const { inputs, unoffered } = draftFromNote({
        ...blankNote,
        'Part of speech': 'Noun',
        Gender: 'n',
        Binyan: 'nitpael',
      });
      expect(inputs.partOfSpeech).toBeUndefined();
      expect(inputs.noun.gender).toBeUndefined();
      expect(inputs.verb.binyan).toBeUndefined();
      expect(unoffered).toEqual({ partOfSpeech: 'Noun', gender: 'n', binyan: 'nitpael' });
    });
  });

  describe('with a binyan by another name', () => {
    test('chooses the binyan it names', () => {
      expect(draftFromNote({ ...blankNote, Binyan: 'Piel' }).inputs.verb.binyan).toBe("pi'el");
    });
  });

  describe('with a blank note', () => {
    test('fills a draft as blank as a new one, with nothing unoffered', () => {
      const { inputs, unoffered } = draftFromNote(blankNote);
      expect(inputs).toEqual(emptyCardDraft().inputs);
      expect(unoffered).toEqual({});
    });
  });

  describe('for the real verb ללכת, saved with a preposition for each meaning', () => {
    const held = realNote('ללכת');

    test('chooses each meaning’s preposition, or None', () => {
      expect(draftFromNote(held).inputs.meanings).toStrictEqual([
        { english: 'to walk, go', preposition: 'ל' },
        { english: 'to happen, go on', preposition: 'none' },
        { english: 'to go away, depart', preposition: 'none' },
        { english: 'to go away from, leave (a place)', preposition: 'מ' },
      ]);
    });

    test('leaves both pasts blank, since its answers predate them', () => {
      const { pastPointed, pastUnpointed } = draftFromNote(held).inputs.verb;
      expect({ pastPointed, pastUnpointed }).toEqual({ pastPointed: '', pastUnpointed: '' });
    });

    test('saves it again with its past moved out of Forms and into the answers', () => {
      const withPast = saved(held, (inputs) => ({
        ...inputs,
        verb: { ...inputs.verb, pastPointed: 'הָלַךְ', pastUnpointed: 'הלך' },
      }));
      expect(changedFields(held, withPast)).toEqual({
        Answer: 'ללכת הלך',
        'Answer pointed': 'לָלֶכֶת הָלַךְ',
        Forms: 'present: הוֹלֵךְ<br>future: יֵלֵךְ',
      });
    });
  });

  describe('for a verb whose pasts are in its answers', () => {
    // Each dagesh before its vowel, where NFC puts the vowel first.
    const unnormalizedWord = 'לְדַב\u05bc\u05b5ר';
    const unnormalizedPast = 'ד\u05bc\u05b4בֵּר';

    test('reads each from its answer, the pointed one as the note spells it', () => {
      const { pastPointed, pastUnpointed } = draftFromNote({
        ...blankNote,
        Word: 'לדבר',
        'Word pointed': unnormalizedWord,
        Answer: 'לדבר דיבר',
        'Answer pointed': `לְדַבֵּר ${unnormalizedPast}`,
        'Part of speech': 'verb',
      }).inputs.verb;
      expect({ pastPointed, pastUnpointed }).toEqual({
        pastPointed: unnormalizedPast,
        pastUnpointed: 'דיבר',
      });
    });
  });

  describe('for a verb whose answers hold another word', () => {
    test('leaves both pasts blank, rather than take what follows it', () => {
      const { pastPointed, pastUnpointed } = draftFromNote({
        ...blankNote,
        Word: 'ללכת',
        'Word pointed': 'לָלֶכֶת',
        Answer: 'לדבר דיבר',
        'Answer pointed': 'לְדַבֵּר דִּבֵּר',
        'Part of speech': 'verb',
      }).inputs.verb;
      expect({ pastPointed, pastUnpointed }).toEqual({ pastPointed: '', pastUnpointed: '' });
    });
  });

  describe('for a verb saved before its meanings took prepositions', () => {
    const held = {
      ...blankNote,
      Word: 'לחכות',
      'Word pointed': 'לְחַכּוֹת',
      Meanings: '1. to wait<br>2. to wait for',
      Answer: 'לחכות ל',
      'Answer pointed': 'לְחַכּוֹת לְ־',
      'Part of speech': 'verb',
      Binyan: "pi'el",
    };

    test('leaves each meaning’s unchosen, whatever the answer held', () => {
      const { inputs, unoffered } = draftFromNote(held);
      expect(inputs.meanings).toStrictEqual([{ english: 'to wait' }, { english: 'to wait for' }]);
      expect(unoffered).toEqual({});
    });

    test('saves another edit with its meanings as they were', () => {
      const withPast = saved(held, (inputs) => ({
        ...inputs,
        verb: { ...inputs.verb, pastPointed: 'חִכָּה', pastUnpointed: 'חיכה' },
      }));
      expect(changedFields(held, withPast)).toEqual({
        Answer: 'לחכות חיכה',
        'Answer pointed': 'לְחַכּוֹת חִכָּה',
      });
    });
  });

  describe('for a noun’s answer', () => {
    test.each([
      ['מים טובים', true],
      ['מים טובות', true],
      ['מים טוב', false],
      ['', false],
    ])('reads %s as only plural: %s', (answer, pluralOnly) => {
      expect(
        draftFromNote({ ...blankNote, Word: 'מים', Answer: answer }).inputs.noun.pluralOnly,
      ).toBe(pluralOnly);
    });
  });

  describe('for Meanings', () => {
    function meanings(html: string) {
      return draftFromNote({ ...blankNote, Meanings: html }).inputs.meanings;
    }

    test('keeps lines that aren’t numbered from 1, one a row', () => {
      expect(meanings('fish<br><br>2. Pisces')).toEqual([
        { english: 'fish' },
        { english: '2. Pisces' },
      ]);
    });

    test('keeps a number that starts a single meaning', () => {
      expect(meanings('1. Kings')).toEqual([{ english: '1. Kings' }]);
    });
  });

  describe('for Audio naming two recordings', () => {
    const audio = `${soundToAnkiField('a.mp3')}${soundToAnkiField('b.mp3')}`;

    test("reads a verb's as the word's and then the past's", () => {
      expect(
        draftFromNote({ ...blankNote, 'Part of speech': 'verb', Audio: audio }).media.audio,
      ).toEqual({ word: stored('a.mp3'), verbPast: stored('b.mp3') });
    });

    test("attaches none for a verb whose binyan has no infinitive, so holds no past's", () => {
      expect(
        draftFromNote({ ...blankNote, 'Part of speech': 'verb', Binyan: "pu'al", Audio: audio })
          .media.audio,
      ).toEqual({ word: undefined, verbPast: undefined });
    });

    test('attaches none for any other part of speech', () => {
      expect(
        draftFromNote({ ...blankNote, 'Part of speech': 'noun', Audio: audio }).media.audio,
      ).toEqual({
        word: undefined,
        verbPast: undefined,
      });
    });
  });

  describe("for a verb's Audio naming one recording", () => {
    const HASHED = `pronunciation_he_הלך-${'0a'.repeat(20)}.mp3`;

    test.each([
      ["the past's, as Forvo names it", 'pronunciation_he_הלך.mp3', 'verbPast'],
      ["the past's, under the name Anki gave a second file", HASHED, 'verbPast'],
      ["the infinitive's, as Forvo names it", 'pronunciation_he_ללכת.mp3', 'word'],
      ["the infinitive's when its name says neither", 'a.mp3', 'word'],
    ])('reads it as %s', (_, filename, form) => {
      const note = {
        ...blankNote,
        Word: 'ללכת',
        Answer: 'ללכת הלך',
        'Part of speech': 'verb',
        Audio: soundToAnkiField(filename),
      };
      expect(draftFromNote(note).media.audio).toEqual({
        word: undefined,
        verbPast: undefined,
        [form]: stored(filename),
      });
    });
  });

  describe('for Audio naming three recordings', () => {
    test('attaches none, even for a verb', () => {
      const audio = ['a.mp3', 'b.mp3', 'c.mp3'].map(soundToAnkiField).join('');
      expect(
        draftFromNote({ ...blankNote, 'Part of speech': 'verb', Audio: audio }).media.audio,
      ).toEqual({ word: undefined, verbPast: undefined });
    });
  });
});
