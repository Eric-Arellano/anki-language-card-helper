import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import { rewordingSwapped, withDefinitionWordingSwapped } from '../meanings/claudes-wording.ts';
import {
  currentImageSearch,
  type Meaning,
  type MeaningLine,
  type OfferedLine,
} from '../meanings/line.ts';
import { offered, toSay as sayInClaudes, swap } from '../testing/meaning-lines.ts';
import { withMeaningsImproved } from './improved-meanings.ts';
import { meaningsRequest } from './meanings-request.ts';
import type { MeaningsRequest, SuggestedMeaning } from './requests.ts';

const amar = realEntry('אמר', 'verb');

const AMAR = amar.definitions;

// What Claude made of the first in `tests/fixtures/claude/meanings-amar.json`.
const toSay: SuggestedMeaning = {
  english: 'to say',
  preposition: 'את',
  fromDefinitionIndices: [0],
};
const toTell: SuggestedMeaning = {
  english: 'to tell (someone)',
  preposition: 'ל',
  fromDefinitionIndices: [0],
};

const STARTED = { onCard: 'started' } as const;
const OFF_CARD = { onCard: 'no' } as const;

const NEW = { isSaved: false, isEntryPicked: true };
const SAVED = { isSaved: true, isEntryPicked: false };

/** A definition's line after Claude answered, which skipped it unless `line` says more. */
function answered(definition: string, line: Partial<OfferedLine> = {}): OfferedLine {
  return offered(definition, { claude: {}, ...line });
}

/** `suggestion` as the line of its `definition`, or a line beside it. */
function reworded(
  { english, preposition }: SuggestedMeaning,
  definition: string,
  line: Partial<OfferedLine> = {},
): OfferedLine {
  return offered(definition, {
    english,
    preposition,
    claude: { english },
    ...((line.definitions ?? []).length < 2 && {
      definitionWording: { source: 'wiktionary', english: definition },
    }),
    ...line,
  });
}

function added(
  { english, preposition }: SuggestedMeaning,
  definitions: string[] = [],
  line: Partial<OfferedLine> = STARTED,
): OfferedLine {
  const [only, ...others] = definitions;
  return {
    english,
    preposition,
    key: `${english} ${preposition}`,
    definitions,
    onCard: 'no',
    ...line,
    claude: { english },
    ...(only !== undefined &&
      others.length === 0 && { definitionWording: { source: 'wiktionary', english: only } }),
  };
}

/** The line for `definition` alone, of the line `key` that combines it with others. */
function part(key: string, definition: string, english = definition): OfferedLine {
  return {
    ...offered(definition, { key: `${key} ${definition}`, english, claude: { english } }),
    ...(english !== definition && {
      definitionWording: { source: 'wiktionary', english: definition },
    }),
  };
}

function requestFor(
  lines: readonly MeaningLine[],
  dictionaryDefinitions: string[] = [],
): MeaningsRequest {
  const entry = { ...amar, definitions: dictionaryDefinitions };
  return meaningsRequest(
    { partOfSpeech: 'verb', word: 'לומר', wordPointed: '', meanings: lines },
    entry,
  );
}

/** Claude's answer about `lines`, applied with nothing changed since. */
function improve(
  lines: readonly MeaningLine[],
  suggested: readonly SuggestedMeaning[],
  definitions?: string[],
  word = NEW,
): MeaningLine[] {
  return withMeaningsImproved(lines, requestFor(lines, definitions), suggested, word);
}

describe('withMeaningsImproved', () => {
  const [say, intend, mean] = AMAR.map((definition) => offered(definition)) as [
    OfferedLine,
    OfferedLine,
    OfferedLine,
  ];
  const blank: MeaningLine = { english: '' };

  describe('with a definition Claude makes several lines of', () => {
    test('lists them in its place, off the card like it, and keeps the definitions Claude skips', () => {
      expect(improve([say, intend, mean, blank], [toSay, toTell], AMAR)).toEqual([
        reworded(toSay, 'to say, tell'),
        added(toTell, ['to say, tell'], OFF_CARD),
        answered('to intend'),
        answered('to mean'),
        blank,
      ]);
    });

    test('puts each on the card, if the definition was', () => {
      expect(improve([{ ...say, onCard: 'chosen' }], [toSay, toTell], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { onCard: 'chosen' }),
        added(toTell, ['to say, tell']),
      ]);
    });

    test('puts no rare sense among them on the card', () => {
      const toUtter = { ...toTell, english: '(literary) to utter' };
      expect(improve([{ ...say, onCard: 'chosen' }], [toSay, toUtter], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { onCard: 'chosen' }),
        added(toUtter, ['to say, tell'], OFF_CARD),
      ]);
    });

    test('leaves out one the learner typed already', () => {
      const typed: MeaningLine = { english: toTell.english, preposition: 'ל' };
      expect(improve([say, typed], [toSay, toTell], AMAR)).toEqual([
        typed,
        reworded(toSay, 'to say, tell'),
      ]);
    });

    test('puts Claude’s note on the line it is about', () => {
      const note = 'It comes before the person told.';
      expect(improve([say], [toSay, { ...toTell, note }], AMAR)).toEqual([
        reworded(toSay, 'to say, tell'),
        {
          ...added(toTell, ['to say, tell'], OFF_CARD),
          claude: { english: toTell.english, note: { preposition: 'ל', text: note } },
        },
      ]);
    });

    test('keeps the definition’s line for the preposition the learner chose', () => {
      const chosen: OfferedLine = { ...say, onCard: 'chosen', preposition: 'ל' };
      expect(improve([chosen], [toSay, toTell], AMAR)).toEqual([
        added(toSay, ['to say, tell']),
        reworded(toTell, 'to say, tell', { onCard: 'chosen' }),
      ]);
    });
  });

  describe('with a definition Claude labels rare', () => {
    // As Claude labelled it in `tests/fixtures/claude/meanings-amar.json`.
    const toIntend: SuggestedMeaning = {
      english: '(literary) to intend',
      preposition: 'none',
      fromDefinitionIndices: [1],
    };

    test('takes it off the card, if it only started there', () => {
      const lines = [
        { ...say, ...STARTED },
        { ...intend, ...STARTED },
      ];
      expect(improve(lines, [toSay, toIntend], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', STARTED),
        reworded(toIntend, 'to intend'),
      ]);
    });

    test.each<[string, Partial<OfferedLine>]>([
      ['the learner added it', { onCard: 'chosen' }],
      ['the learner chose its preposition', { ...STARTED, preposition: 'none' }],
    ])('leaves it on the card, if %s', (_, line) => {
      expect(improve([say, { ...intend, ...line }], [toSay, toIntend], AMAR)).toEqual([
        reworded(toSay, 'to say, tell'),
        reworded(toIntend, 'to intend', line),
      ]);
    });
  });

  describe('with a definition whose wording Claude keeps', () => {
    test('has no other wording to offer', () => {
      const kept: SuggestedMeaning = { ...toSay, english: 'to say, tell' };
      expect(improve([say], [kept], AMAR)).toEqual([
        { ...say, preposition: 'את', claude: { english: 'to say, tell' } },
      ]);
    });
  });

  describe('with definitions Claude combines', () => {
    const toMeanIt: SuggestedMeaning = {
      english: 'to mean',
      preposition: 'את',
      fromDefinitionIndices: [1, 2],
    };

    test('makes them one line, on the one that was on the card', () => {
      expect(improve([intend, { ...mean, onCard: 'chosen' }], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to mean', {
          onCard: 'chosen',
          definitions: ['to mean', 'to intend'],
          parts: [part('to mean', 'to mean'), part('to mean', 'to intend')],
        }),
      ]);
    });

    test('keeps it the learner’s choice, if they added only a later one', () => {
      const lines: OfferedLine[] = [
        { ...intend, ...STARTED },
        { ...mean, onCard: 'chosen' },
      ];
      expect(improve(lines, [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to intend', {
          onCard: 'chosen',
          definitions: ['to intend', 'to mean'],
          parts: [part('to intend', 'to intend'), part('to intend', 'to mean')],
        }),
      ]);
    });

    test('keeps Claude’s wording for each alone, and Wiktionary’s where Claude gave none', () => {
      const separately = [{ definitionIndex: 1, english: 'to plan (to do)' }];
      const [line] = improve([intend, mean], [{ ...toMeanIt, separately }], AMAR);
      expect(line?.parts).toEqual([
        part('to intend', 'to intend', 'to plan (to do)'),
        part('to intend', 'to mean'),
      ]);
    });

    test('leaves out one the learner edited', () => {
      const edited: OfferedLine = { ...mean, english: 'to mean to' };
      expect(improve([intend, edited], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to intend'),
        { ...edited, claude: {} },
      ]);
    });

    test('leaves out one with another preposition chosen', () => {
      const chosen: OfferedLine = { ...mean, preposition: 'ל' };
      expect(improve([intend, chosen], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to intend'),
        { ...chosen, claude: {} },
      ]);
    });

    test('takes none into a line the learner edited', () => {
      const edited: OfferedLine = { ...intend, english: 'to intend to', onCard: 'chosen' };
      expect(improve([edited, mean], [toMeanIt], AMAR)).toEqual([
        { ...edited, preposition: 'את', claude: {} },
        answered('to mean'),
      ]);
    });

    test('takes none into a line with another preposition chosen', () => {
      const chosen: OfferedLine = { ...intend, onCard: 'chosen', preposition: 'ל' };
      expect(improve([chosen, mean], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to intend', {
          onCard: 'chosen',
          preposition: 'ל',
          claude: { english: 'to mean', note: { preposition: 'ל', instead: 'את' } },
        }),
        answered('to mean'),
      ]);
    });

    test('puts a line beside another’s on the card, where it takes in a definition there', () => {
      const toSayOrMean = { ...toMeanIt, english: 'to say, mean', fromDefinitionIndices: [0, 2] };
      const lines: OfferedLine[] = [
        { ...say, onCard: 'chosen' },
        { ...mean, onCard: 'chosen' },
      ];
      expect(improve(lines, [toSay, toSayOrMean], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { onCard: 'chosen' }),
        added(toSayOrMean, ['to say, tell', 'to mean'], {
          onCard: 'chosen',
          parts: [part('to say, mean את', 'to say, tell'), part('to say, mean את', 'to mean')],
        }),
      ]);
    });
  });

  describe('with a line drawn from a definition and one that has its own', () => {
    const toSayOrMean: SuggestedMeaning = {
      english: 'to say, mean',
      preposition: 'ל',
      fromDefinitionIndices: [0, 2],
    };

    test('takes the place of the definition it combines', () => {
      const lines: MeaningLine[] = [
        { ...say, onCard: 'chosen' },
        { english: 'to order' },
        { ...mean, onCard: 'chosen' },
      ];
      expect(improve(lines, [toSay, toSayOrMean], AMAR).map(({ english }) => english)).toEqual([
        'to say',
        'to order',
        'to say, mean',
      ]);
    });

    test('is from only the first, where the other keeps its line', () => {
      const toMean = { ...toSay, english: 'to mean (something)', fromDefinitionIndices: [2] };
      expect(improve([say, mean], [toSay, toMean, toSayOrMean], AMAR)).toEqual([
        reworded(toSay, 'to say, tell'),
        reworded(toMean, 'to mean'),
        added(toSayOrMean, ['to say, tell'], OFF_CARD),
      ]);
    });
  });

  describe('with a meaning the learner worded', () => {
    test('fills only its preposition, and offers what another preposition gives', () => {
      const typed: MeaningLine = { english: 'to say, tell' };
      const fromRow = [
        { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] },
        { ...toTell, fromRowIndex: 0, fromDefinitionIndices: [] },
      ];
      expect(improve([typed], fromRow)).toEqual([
        { english: 'to say, tell', preposition: 'את', claude: {} },
        {
          ...added(toTell),
          claude: { english: toTell.english, splitFrom: 'to say, tell' },
        },
      ]);
    });

    test('keeps a definition as edited', () => {
      const edited: OfferedLine = { ...say, english: 'to say out loud', onCard: 'chosen' };
      const fromRow = { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] };
      expect(improve([edited], [fromRow], AMAR)).toEqual([
        { ...edited, preposition: 'את', claude: {} },
      ]);
    });

    test('takes the preposition of the one Claude worded the same', () => {
      const typed: MeaningLine = { english: 'to tell (someone)' };
      const fromRow = [toSay, toTell].map((each) => ({
        ...each,
        fromRowIndex: 0,
        fromDefinitionIndices: [],
      }));
      expect(improve([typed], fromRow)).toEqual([
        { ...added(toSay), claude: { english: 'to say', splitFrom: typed.english } },
        { ...typed, preposition: 'ל', claude: {} },
      ]);
    });

    test('fills the second of two alike, not a definition off the card edited to match', () => {
      const alike: Meaning = { english: 'to say' };
      const edited: OfferedLine = { ...say, ...alike };
      const lines: MeaningLine[] = [edited, { ...alike, preposition: 'ל' }, alike];
      const fromRow = { ...toSay, fromRowIndex: 1, fromDefinitionIndices: [] };
      expect(improve(lines, [fromRow], AMAR)).toEqual([
        { ...alike, preposition: 'ל' },
        { ...alike, preposition: 'את', claude: {} },
        { ...edited, claude: {} },
      ]);
    });

    test('fills a typed line that holds a definition word for word, and offers Claude’s', () => {
      const [definition = ''] = AMAR;
      expect(improve([{ english: definition }], [toSay], AMAR.slice(0, 1))).toEqual([
        {
          english: definition,
          preposition: 'את',
          claude: {},
          rewording: { claudes: 'to say' },
        },
      ]);
    });

    describe('and Claude words better', () => {
      const rewordedRow: SuggestedMeaning = {
        ...toSay,
        rewording: 'to say',
        fromRowIndex: 0,
        fromDefinitionIndices: [],
      };

      test('keeps the learner’s, and offers Claude’s under it', () => {
        const typed: MeaningLine = { english: 'to say things', preposition: 'את' };
        expect(improve([typed], [rewordedRow])).toEqual([
          { ...typed, claude: {}, rewording: { claudes: 'to say' } },
        ]);
      });

      test.each<[string, MeaningLine]>([
        ['is the learner’s already', { english: 'to say' }],
        [
          'is beside a definition already',
          { ...swap(sayInClaudes), english: 'to say out loud', onCard: 'chosen' },
        ],
      ])('offers nothing where the wording %s', (_, line) => {
        expect(improve([line], [rewordedRow])[0]?.rewording).toBeUndefined();
      });

      test.each<[string, MeaningLine]>([
        ['Claude gave a definition', { ...sayInClaudes, onCard: 'chosen' }],
        ['Wiktionary gave', { ...swap(sayInClaudes), onCard: 'chosen' }],
        [
          'Claude offered for a typed meaning',
          { english: 'to say', rewording: { claudes: 'to say', learners: 'to speak' } },
        ],
      ])('never rewords the wording %s', (_, line) => {
        const [improved] = improve([line], [{ ...rewordedRow, rewording: 'to utter' }]);
        expect(improved?.rewording).toEqual(line.rewording);
      });
    });
  });

  describe('with a definition that a line of the learner’s covers', () => {
    const typed: MeaningLine = { english: 'to say', preposition: 'את' };
    const covering = { ...toSay, fromRowIndex: 0 };
    const PICKED = { isSaved: true, isEntryPicked: true };

    test.each<[string, Partial<OfferedLine>, Partial<OfferedLine>]>([
      ['offers it still, where the learner picked the entry', OFF_CARD, OFF_CARD],
      ['takes it off the card, where it only started there', STARTED, OFF_CARD],
      [
        'leaves it on the card, where the learner added it',
        { onCard: 'chosen' },
        { onCard: 'chosen' },
      ],
    ])('%s', (_, before, after) => {
      expect(improve([typed, { ...say, ...before }], [covering], AMAR, PICKED)).toEqual(
        expect.arrayContaining([{ ...typed, claude: {} }, answered('to say, tell', after)]),
      );
    });

    test('doesn’t offer it, where the learner didn’t pick the entry', () => {
      expect(improve([typed, say, intend], [covering], AMAR, SAVED)).toEqual([
        { ...typed, claude: {} },
        answered('to intend'),
      ]);
    });

    test('offers what it means with another preposition', () => {
      expect(improve([typed, say], [covering, toTell], AMAR, SAVED)).toEqual([
        { ...typed, claude: {} },
        reworded(toTell, 'to say, tell'),
      ]);
    });

    test('offers it, where the line has been edited since', () => {
      const edited: MeaningLine = { english: 'to shout' };
      expect(
        withMeaningsImproved([edited, say], requestFor([typed, say], AMAR), [covering], SAVED),
      ).toEqual([edited, answered('to say, tell')]);
    });
  });

  describe('with a preposition the learner chose', () => {
    const toHelp: SuggestedMeaning = {
      english: 'to help',
      preposition: 'ל',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
      note: 'It comes before the person helped.',
    };

    test('keeps it, noting what Claude would choose', () => {
      expect(improve([{ english: 'to help', preposition: 'את' }], [toHelp])).toEqual([
        {
          english: 'to help',
          preposition: 'את',
          claude: { note: { preposition: 'את', instead: 'ל', text: toHelp.note } },
        },
      ]);
    });

    test('adds only Claude’s own note where they agree', () => {
      expect(improve([{ english: 'to help', preposition: 'ל' }], [toHelp])).toEqual([
        {
          english: 'to help',
          preposition: 'ל',
          claude: { note: { preposition: 'ל', text: toHelp.note } },
        },
      ]);
    });
  });

  describe('with a meaning Claude adds', () => {
    const toOrder: SuggestedMeaning = {
      english: 'to order',
      preposition: 'ל',
      fromDefinitionIndices: [],
    };

    test('starts it on the card, but for a rare sense', () => {
      const toCommand = { ...toOrder, english: '(archaic) to command' };
      expect(improve([], [toOrder, toCommand])).toEqual([
        added(toOrder),
        added(toCommand, [], OFF_CARD),
      ]);
    });

    test('only offers it for a saved word', () => {
      const typed: MeaningLine = { english: 'to say', preposition: 'את' };
      expect(improve([typed], [toOrder], [], SAVED)).toEqual([typed, added(toOrder, [], OFF_CARD)]);
    });

    test('leaves it out where the list has it already', () => {
      const typed: MeaningLine = { english: 'to order', preposition: 'ל' };
      expect(improve([typed], [toOrder])).toEqual([typed]);
      const edited = { ...added(toOrder), english: 'to command' };
      expect(improve([edited], [toOrder])).toEqual([edited]);
    });

    test('offers it where the list has it with another preposition', () => {
      const typed: MeaningLine = { english: 'to order', preposition: 'את' };
      expect(improve([typed], [toOrder])).toEqual([typed, added(toOrder)]);
    });
  });

  describe('with a noun', () => {
    const [dog = '', scoundrel = ''] = realEntry('כלב', 'noun').definitions;
    // As Claude answered in `tests/fixtures/claude/meanings-kelev.json`.
    const toDog: SuggestedMeaning = { english: 'dog', fromDefinitionIndices: [0] };

    test('shortens a definition, choosing no preposition', () => {
      const [line, ...others] = improve([offered(dog, STARTED)], [toDog], [dog, scoundrel]);
      expect(others).toEqual([]);
      expect(line).toStrictEqual({
        english: 'dog',
        key: dog,
        definitions: [dog],
        ...STARTED,
        claude: { english: 'dog' },
        definitionWording: { source: 'wiktionary', english: dog },
      });
    });

    test('keeps a preposition chosen while the word was a verb, saying nothing of it', () => {
      const chosen = offered(dog, { onCard: 'chosen', preposition: 'ל' });
      expect(improve([chosen], [toDog], [dog, scoundrel])).toEqual([
        reworded({ ...toDog, preposition: 'ל' }, dog, { onCard: 'chosen' }),
      ]);
      const typed: MeaningLine = { english: 'dog', preposition: 'ל' };
      expect(improve([typed], [{ ...toDog, fromDefinitionIndices: [] }])).toEqual([typed]);
    });
  });

  describe('when the lines have changed since Claude was asked', () => {
    const fromRow = { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] };
    const typed: Meaning = { english: 'to say' };

    test('leaves alone a typed line since edited', () => {
      const edited = { english: 'to shout' };
      expect(withMeaningsImproved([edited], requestFor([typed]), [fromRow], NEW)).toEqual([edited]);
    });

    test('brings back no line since removed', () => {
      expect(withMeaningsImproved([blank], requestFor([typed]), [fromRow], NEW)).toEqual([blank]);
    });

    test('keeps a definition as since edited, and still fills its preposition', () => {
      const edited: OfferedLine = { ...say, english: 'to say aloud', onCard: 'chosen' };
      expect(
        withMeaningsImproved(
          [edited],
          requestFor([{ ...say, onCard: 'chosen' }], AMAR),
          [toSay],
          NEW,
        ),
      ).toEqual([{ ...edited, preposition: 'את', claude: {} }]);
    });

    test('keeps a definition since removed off the card', () => {
      expect(
        withMeaningsImproved(
          [say, blank],
          requestFor([{ ...say, onCard: 'chosen' }], AMAR),
          [toSay],
          NEW,
        ),
      ).toEqual([reworded(toSay, 'to say, tell'), blank]);
    });

    test('fills neither of two alike once one is gone', () => {
      const left: MeaningLine = { english: 'to say' };
      expect(
        withMeaningsImproved(
          [left],
          requestFor([{ ...typed, preposition: 'ל' }, typed]),
          [fromRow],
          NEW,
        ),
      ).toEqual([left]);
    });
  });

  describe('when asked again', () => {
    test('fills a new meaning, and rewords or offers again nothing it answered before', () => {
      const first = improve([say, intend], [toSay], AMAR);
      const lines = [...first, { english: 'to order' }];
      const again = improve(
        lines,
        [
          { english: 'to order', preposition: 'ל', fromRowIndex: 0, fromDefinitionIndices: [] },
          { ...toSay, english: 'to say (something)' },
        ],
        AMAR,
      );
      expect(again).toEqual([
        { english: 'to order', preposition: 'ל', claude: {} },
        reworded(toSay, 'to say, tell'),
        answered('to intend'),
      ]);
    });

    test('offers no meaning that a line swapped to Wiktionary’s wording still holds', () => {
      const [line] = improve([say], [toSay], AMAR) as [OfferedLine];
      const swapped = withDefinitionWordingSwapped([line], line);
      expect(improve(swapped, [{ ...toSay, fromDefinitionIndices: [] }], AMAR)).toEqual(swapped);
    });

    test('fills a cleared preposition, keeping the wording and what it said before', () => {
      const note = { preposition: 'ל', text: 'It comes before the person told.' } as const;
      const lines: OfferedLine[] = [
        { ...say, onCard: 'chosen', claude: {} },
        {
          ...mean,
          english: 'to intend to say',
          onCard: 'chosen',
          claude: { english: 'to mean', note },
        },
      ];
      const suggested = [0, 1].map((fromRowIndex) => ({
        ...toSay,
        fromRowIndex,
        fromDefinitionIndices: [],
      }));
      expect(improve(lines, suggested, AMAR)).toEqual(
        lines.map((line) => ({ ...line, preposition: 'את' })),
      );
    });

    test('says nothing of a preposition chosen since it answered', () => {
      const line = reworded({ ...toSay, preposition: 'ל' }, 'to say, tell', { onCard: 'chosen' });
      expect(improve([line], [toSay], AMAR)).toEqual([line]);
    });

    test('offers nothing more beside a line it answered before', () => {
      const line: MeaningLine = { english: 'to say', preposition: 'את', claude: {} };
      expect(
        improve(
          [line],
          [
            { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] },
            { ...toTell, fromRowIndex: 0, fromDefinitionIndices: [] },
          ],
        ),
      ).toEqual([line]);
    });
  });

  test('puts meanings that only started on the card in Claude’s order', () => {
    const lines = [say, intend, mean].map((line) => ({ ...line, ...STARTED }));
    const toMean = { ...toTell, english: 'to mean', fromDefinitionIndices: [2] };
    expect(improve(lines, [toMean, toSay], AMAR).map(({ english }) => english)).toEqual([
      'to mean',
      'to say',
      'to intend',
    ]);
  });

  test('puts meanings in Claude’s order, but keeps the order of those the learner chose', () => {
    const lines: MeaningLine[] = [
      { ...say, onCard: 'chosen' },
      intend,
      { ...mean, onCard: 'chosen' },
      { english: 'to order' },
      blank,
    ];
    const suggested = [
      { ...toTell, english: 'to mean', fromDefinitionIndices: [2] },
      { ...toTell, english: 'to intend', fromDefinitionIndices: [1] },
      toSay,
    ];
    expect(improve(lines, suggested, AMAR).map(({ english }) => english)).toEqual([
      'to say',
      'to mean',
      'to intend',
      'to order',
      '',
    ]);
  });

  describe('with a phrase to search for pictures with', () => {
    const phrase = 'person speaking into microphone';
    const imageSearch = { phrase, replacesEnglish: true };

    function searchesOf(lines: readonly MeaningLine[]) {
      return lines.map(currentImageSearch);
    }

    test('keeps it on a definition, in Claude’s wording or Wiktionary’s', () => {
      const improved = improve([say], [{ ...toSay, imageSearch }], AMAR);
      const [line] = improved;
      expect(searchesOf(improved)).toEqual([phrase]);
      expect(line && searchesOf(withDefinitionWordingSwapped(improved, line))).toEqual([phrase]);
    });

    test('keeps it on the learner’s line, in their wording or Claude’s', () => {
      const typed: MeaningLine = { english: 'to say out loud', preposition: 'את' };
      const improved = improve(
        [typed],
        [
          {
            ...toSay,
            english: typed.english,
            fromRowIndex: 0,
            fromDefinitionIndices: [],
            rewording: 'to say',
            imageSearch,
          },
        ],
      );
      const [line] = improved;
      expect(searchesOf(improved)).toEqual([phrase]);
      expect(line && searchesOf([{ ...line, ...rewordingSwapped(line) }])).toEqual([phrase]);
    });

    test('drops it once the learner words the meaning another way', () => {
      const [line] = improve([say], [{ ...toSay, imageSearch }], AMAR);
      expect(line && currentImageSearch({ ...line, english: 'to say again' })).toBeUndefined();
    });

    test('isn’t for a definition the learner edited while Claude answered', () => {
      const asked = requestFor([say], AMAR);
      const edited: OfferedLine[] = [{ ...say, english: 'to recite', onCard: 'chosen' }];
      const improved = withMeaningsImproved(edited, asked, [{ ...toSay, imageSearch }], NEW);
      expect(searchesOf(improved)).toEqual([undefined]);
    });

    test('drops an earlier one where Claude now finds the English good enough', () => {
      const improved = improve([{ ...say, onCard: 'chosen' }], [{ ...toSay, imageSearch }], AMAR);
      const again = { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] };
      expect(
        searchesOf(
          improve(improved, [{ ...again, imageSearch: { phrase, replacesEnglish: false } }], AMAR),
        ),
      ).toEqual([undefined]);
    });
  });
});
