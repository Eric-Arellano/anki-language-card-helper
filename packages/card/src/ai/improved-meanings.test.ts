import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import { withWordingSwapped } from '../meanings/claudes-wording.ts';
import type { Meaning, MeaningLine, OfferedLine } from '../meanings/line.ts';
import {
  canImproveMeanings,
  isAboutSameWord,
  meaningsRequest,
  withMeaningsImproved,
} from './improved-meanings.ts';
import type { MeaningsRequest, SuggestedMeaning } from './requests.ts';

const diber = realEntry('דיבר', 'verb');
const amar = realEntry('אמר', 'verb');

describe('meaningsRequest', () => {
  test('sends the filled meanings, trimmed, and the picked verb’s prepositions', () => {
    expect(
      meaningsRequest(
        {
          partOfSpeech: 'verb',
          word: ' לחכות ',
          pointed: 'לְחַכּוֹת ',
          meanings: [
            { english: ' to await ', preposition: 'ל' },
            { english: ' ' },
            { english: 'to await' },
          ],
        },
        realEntry('חיכה', 'verb'),
      ),
    ).toEqual({
      partOfSpeech: 'verb',
      word: 'לחכות',
      pointed: 'לְחַכּוֹת',
      meanings: [{ english: 'to await', preposition: 'ל' }, { english: 'to await' }],
      dictionaryDefinitions: [{ english: 'to wait, wait for [with לְ־ ‘for’]', isCovered: true }],
      dictionaryPrepositions: ['ל'],
    });
  });

  describe('with a definition', () => {
    const speak = offered('to speak (say words)');

    test.each<[string, MeaningLine, MeaningsRequest['dictionaryDefinitions'][number]]>([
      ['only offered', speak, { english: speak.key, isCovered: false }],
      ['checked', { ...speak, checked: true }, { english: speak.key, isCovered: false }],
      ['typed word for word', { english: speak.key }, { english: speak.key, isCovered: false }],
      [
        'given a preposition',
        { ...speak, checked: true, preposition: 'עם' },
        { english: speak.key, isCovered: false, preposition: 'עם' },
      ],
      [
        'edited, then unchecked',
        { ...speak, english: 'to speak up' },
        { english: speak.key, isCovered: false },
      ],
    ])('%s, sends it to be answered about, and no line', (_, line, expected) => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [line] },
        diber,
      );
      expect(request.dictionaryDefinitions).toEqual([expected]);
      expect(request.meanings).toEqual([]);
    });

    test.each<[string, MeaningLine]>([
      ['edited', { ...speak, english: 'to speak up', checked: true }],
      ['Claude answered about', { ...speak, english: 'to speak', checked: true, claude: {} }],
    ])('%s, sends the line in its place', (_, line) => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [line] },
        diber,
      );
      expect(request.dictionaryDefinitions).toEqual([{ english: speak.key, isCovered: true }]);
      expect(request.meanings).toEqual([{ english: line.english }]);
    });
  });

  describe('with an entry that isn’t a verb', () => {
    test('sends its definitions, as the editor lists them, but no prepositions', () => {
      const kelev = realEntry('כלב', 'noun');
      const request = meaningsRequest(
        { partOfSpeech: 'noun', word: 'כלב', pointed: '', meanings: [] },
        kelev,
      );
      expect(request.dictionaryDefinitions).toEqual(
        kelev.definitions.map((english) => ({ english, isCovered: true })),
      );
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });

  describe('with a word that is no longer a verb', () => {
    test('sends no preposition, neither one chosen before nor the entry’s', () => {
      const chika = realEntry('חיכה', 'verb');
      const [toWait = ''] = chika.definitions;
      const meanings: MeaningLine[] = [
        { english: 'to await', preposition: 'ל' },
        offered(toWait, { preposition: 'ל' }),
      ];
      const request = meaningsRequest(
        { partOfSpeech: 'other', word: 'לחכות', pointed: '', meanings },
        chika,
      );
      expect(request.meanings).toEqual([{ english: 'to await' }]);
      expect(request.dictionaryDefinitions).toEqual([{ english: toWait, isCovered: false }]);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });

  describe('with no entry', () => {
    test('sends no definitions or prepositions', () => {
      const request = meaningsRequest(
        { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [] },
        undefined,
      );
      expect(request.dictionaryDefinitions).toEqual([]);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });
});

describe('canImproveMeanings', () => {
  test.each<[string, MeaningLine[], boolean]>([
    ['a definition Claude hasn’t been asked about', [offered('to mean')], true],
    ['a typed meaning with no preposition', [{ english: 'to talk' }], true],
    ['a checked one with no preposition', [answered('to mean', { checked: true })], true],
    ['only an unchecked one with no preposition', [answered('to mean')], false],
    ['every preposition chosen', [{ english: 'to talk', preposition: 'עם' }], false],
    ['nothing but a blank row', [{ english: '' }], false],
  ])('for a verb, with %s', (_, lines, expected) => {
    expect(canImproveMeanings(lines, 'verb')).toBe(expected);
  });

  test.each<[string, MeaningLine[], boolean]>([
    ['a definition Claude hasn’t been asked about', [offered('wing')], true],
    ['only one Claude answered about', [answered('wing', { checked: true })], false],
    ['only a typed meaning', [{ english: 'wing' }], false],
  ])('for a noun, with %s', (_, lines, expected) => {
    expect(canImproveMeanings(lines, 'noun')).toBe(expected);
  });
});

describe('isAboutSameWord', () => {
  const asked = meaningsRequest(
    { partOfSpeech: 'verb', word: 'לדבר', pointed: '', meanings: [] },
    diber,
  );

  test('ignores a change to the niqqud, the meanings or a definition’s line', () => {
    const line = offered('to speak (say words)', { preposition: 'עם' });
    const meanings = [{ english: 'to talk' }, line];
    const now = meaningsRequest(
      { partOfSpeech: 'verb', word: 'לדבר', pointed: 'לְדַבֵּר', meanings },
      diber,
    );
    expect(isAboutSameWord(asked, now)).toBe(true);
  });

  test('tells another word, part of speech or entry apart', () => {
    expect(isAboutSameWord(asked, { ...asked, word: 'לספר' })).toBe(false);
    expect(isAboutSameWord(asked, { ...asked, partOfSpeech: 'noun' })).toBe(false);
    expect(isAboutSameWord(asked, { ...asked, dictionaryDefinitions: [] })).toBe(false);
  });
});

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

const STARTED = { checked: true, startedChecked: true } as const;
const UNCHECKED = { checked: false } as const;

function offered(definition: string, line: Partial<OfferedLine> = {}): OfferedLine {
  return {
    english: definition,
    key: definition,
    definitions: [definition],
    checked: false,
    ...line,
  };
}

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
      otherWording: { source: 'wiktionary', english: definition },
    }),
    ...line,
  });
}

function added(
  { english, preposition }: SuggestedMeaning,
  definitions: string[] = [],
  check: Partial<OfferedLine> = STARTED,
): OfferedLine {
  const [only, ...others] = definitions;
  return {
    english,
    preposition,
    key: `${english} ${preposition}`,
    definitions,
    checked: false,
    ...check,
    claude: { english },
    ...(only !== undefined &&
      others.length === 0 && { otherWording: { source: 'wiktionary', english: only } }),
  };
}

/** The line for `definition` alone, of the line `key` that combines it with others. */
function part(key: string, definition: string, english = definition): OfferedLine {
  return {
    ...offered(definition, { key: `${key} ${definition}`, english, claude: { english } }),
    ...(english !== definition && {
      otherWording: { source: 'wiktionary', english: definition },
    }),
  };
}

function requestFor(
  lines: readonly MeaningLine[],
  dictionaryDefinitions: string[] = [],
): MeaningsRequest {
  const entry = { ...amar, definitions: dictionaryDefinitions };
  return meaningsRequest(
    { partOfSpeech: 'verb', word: 'לומר', pointed: '', meanings: lines },
    entry,
  );
}

/** Claude's answer about `lines`, applied with nothing changed since. */
function improve(
  lines: readonly MeaningLine[],
  suggested: readonly SuggestedMeaning[],
  definitions?: string[],
): MeaningLine[] {
  return withMeaningsImproved(lines, requestFor(lines, definitions), suggested);
}

describe('withMeaningsImproved', () => {
  const [say, intend, mean] = AMAR.map((definition) => offered(definition)) as [
    OfferedLine,
    OfferedLine,
    OfferedLine,
  ];
  const blank: MeaningLine = { english: '' };

  describe('with a definition Claude makes several lines of', () => {
    test('lists them in its place, unchecked like it, and keeps the definitions Claude skips', () => {
      expect(improve([say, intend, mean, blank], [toSay, toTell], AMAR)).toEqual([
        reworded(toSay, 'to say, tell'),
        added(toTell, ['to say, tell'], UNCHECKED),
        answered('to intend'),
        answered('to mean'),
        blank,
      ]);
    });

    test('checks each, if the definition was checked', () => {
      expect(improve([{ ...say, checked: true }], [toSay, toTell], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { checked: true }),
        added(toTell, ['to say, tell']),
      ]);
    });

    test('checks no rare sense among them', () => {
      const toUtter = { ...toTell, english: '(literary) to utter' };
      expect(improve([{ ...say, checked: true }], [toSay, toUtter], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { checked: true }),
        added(toUtter, ['to say, tell'], UNCHECKED),
      ]);
    });

    test('keeps the definition’s line for the preposition the learner chose', () => {
      const checked: OfferedLine = { ...say, checked: true, preposition: 'ל' };
      expect(improve([checked], [toSay, toTell], AMAR)).toEqual([
        added(toSay, ['to say, tell']),
        reworded(toTell, 'to say, tell', { checked: true }),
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

    test('unchecks it, if it only started checked', () => {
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
      ['the learner checked it', { checked: true }],
      ['the learner chose its preposition', { ...STARTED, preposition: 'none' }],
    ])('leaves it checked, if %s', (_, line) => {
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

    test('makes them one line, on the one that was checked', () => {
      expect(improve([intend, { ...mean, checked: true }], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to mean', {
          checked: true,
          definitions: ['to mean', 'to intend'],
          parts: [part('to mean', 'to mean'), part('to mean', 'to intend')],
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
      const edited: OfferedLine = { ...intend, english: 'to intend to', checked: true };
      expect(improve([edited, mean], [toMeanIt], AMAR)).toEqual([
        { ...edited, preposition: 'את', claude: {} },
        answered('to mean'),
      ]);
    });

    test('takes none into a line with another preposition chosen', () => {
      const chosen: OfferedLine = { ...intend, checked: true, preposition: 'ל' };
      expect(improve([chosen, mean], [toMeanIt], AMAR)).toEqual([
        reworded(toMeanIt, 'to intend', {
          checked: true,
          preposition: 'ל',
          claude: { english: 'to mean', note: { preposition: 'ל', instead: 'את' } },
        }),
        answered('to mean'),
      ]);
    });

    test('checks a line beside another’s, where it takes in a checked definition', () => {
      const toSayOrMean = { ...toMeanIt, english: 'to say, mean', fromDefinitionIndices: [0, 2] };
      const lines = [
        { ...say, checked: true },
        { ...mean, checked: true },
      ];
      expect(improve(lines, [toSay, toSayOrMean], AMAR)).toEqual([
        reworded(toSay, 'to say, tell', { checked: true }),
        added(toSayOrMean, ['to say, tell', 'to mean'], {
          checked: true,
          parts: [part('to say, mean את', 'to say, tell'), part('to say, mean את', 'to mean')],
        }),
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
        added(toTell),
      ]);
    });

    test('keeps a definition as edited', () => {
      const edited: OfferedLine = { ...say, english: 'to say out loud', checked: true };
      const fromRow = { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] };
      expect(improve([edited], [fromRow], AMAR)).toEqual([
        { ...edited, preposition: 'את', claude: {} },
      ]);
    });

    test('fills a typed line that holds a definition word for word', () => {
      expect(
        improve([{ english: 'to mean' }], [{ ...toSay, fromDefinitionIndices: [2] }], AMAR),
      ).toEqual([{ english: 'to mean', preposition: 'את', claude: {} }]);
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

    test('starts it checked, but for a rare sense', () => {
      const toCommand = { ...toOrder, english: '(archaic) to command' };
      expect(improve([], [toOrder, toCommand])).toEqual([
        added(toOrder),
        added(toCommand, [], UNCHECKED),
      ]);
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
        otherWording: { source: 'wiktionary', english: dog },
      });
    });

    test('keeps a preposition chosen while the word was a verb, saying nothing of it', () => {
      const chosen = offered(dog, { checked: true, preposition: 'ל' });
      expect(improve([chosen], [toDog], [dog, scoundrel])).toEqual([
        reworded({ ...toDog, preposition: 'ל' }, dog, { checked: true }),
      ]);
    });
  });

  describe('when the lines have changed since Claude was asked', () => {
    const fromRow = { ...toSay, fromRowIndex: 0, fromDefinitionIndices: [] };
    const typed: Meaning = { english: 'to say' };

    test('leaves alone a typed line since edited', () => {
      const edited = { english: 'to shout' };
      expect(withMeaningsImproved([edited], requestFor([typed]), [fromRow])).toEqual([edited]);
    });

    test('brings back no line since removed', () => {
      expect(withMeaningsImproved([blank], requestFor([typed]), [fromRow])).toEqual([blank]);
    });

    test('keeps a definition as since edited, and still fills its preposition', () => {
      const edited: OfferedLine = { ...say, english: 'to say aloud', checked: true };
      expect(
        withMeaningsImproved([edited], requestFor([{ ...say, checked: true }], AMAR), [toSay]),
      ).toEqual([{ ...edited, preposition: 'את', claude: {} }]);
    });

    test('keeps a definition since unchecked off the card', () => {
      expect(
        withMeaningsImproved([say, blank], requestFor([{ ...say, checked: true }], AMAR), [toSay]),
      ).toEqual([reworded(toSay, 'to say, tell'), blank]);
    });

    test('fills neither of two alike once one is gone', () => {
      const left: MeaningLine = { english: 'to say' };
      expect(
        withMeaningsImproved([left], requestFor([{ ...typed, preposition: 'ל' }, typed]), [
          fromRow,
        ]),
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
      const swapped = withWordingSwapped([line], line);
      expect(improve(swapped, [{ ...toSay, fromDefinitionIndices: [] }], AMAR)).toEqual(swapped);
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

  test('puts meanings that only started checked in Claude’s order', () => {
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
      { ...say, checked: true },
      intend,
      { ...mean, checked: true },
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
});
