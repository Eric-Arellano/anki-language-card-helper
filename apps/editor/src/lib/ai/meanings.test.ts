import type { DefinitionAsked, MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { PARTS_OF_SPEECH } from '@anki-hebrew/hebrew/part-of-speech.ts';
import meaningsKelev from '@anki-hebrew/tests/fixtures/claude/meanings-kelev.json' with {
  type: 'json',
};
import meaningsLishmor from '@anki-hebrew/tests/fixtures/claude/meanings-lishmor.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { MEANING_RULES } from './meaning-rules.ts';
import { meaningsPrompt, suggestMeanings, toMeaningSuggestions } from './meanings.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

// As the dictionary has שָׁמַר.
const lishmor: MeaningsRequest = {
  partOfSpeech: 'verb',
  word: 'לשמור',
  wordPointed: 'לִשְׁמֹר',
  meanings: [{ english: 'to keep, guard' }],
  dictionaryDefinitions: ['to guard', '(by extension) to keep', '(computing) to save'].map(
    unanswered,
  ),
  dictionaryPrepositions: [],
};

const kelev: MeaningsRequest = {
  partOfSpeech: 'noun',
  word: 'כלב',
  wordPointed: 'כֶּלֶב',
  meanings: [{ english: 'dog' }],
  dictionaryDefinitions: realEntry('כלב', 'noun').definitions.map(unanswered),
  dictionaryPrepositions: [],
};

type AnswerLine = Parameters<typeof toMeaningSuggestions>[0]['meanings'][number];

function answerLine(line: Partial<AnswerLine> = {}): AnswerLine {
  return {
    from: null,
    definitions: [],
    english: 'to keep',
    separately: [],
    preposition: 'את',
    note: null,
    ...line,
  };
}

function unanswered(english: string): DefinitionAsked {
  return { english, isCovered: false };
}

describe('meaningsPrompt', () => {
  test('sends the verb, its niqqud, the dictionary’s definitions and the learner’s lines', () => {
    expect(meaningsPrompt(lishmor).user).toBe(
      [
        'Verb: לשמור',
        'With niqqud: לִשְׁמֹר',
        'Dictionary definitions:',
        '1. to guard',
        '2. (by extension) to keep',
        '3. (computing) to save',
        'The learner’s lines:',
        '1. to keep, guard [not chosen]',
      ].join('\n'),
    );
  });

  test('marks a definition that is covered, or has a preposition chosen', () => {
    const { user } = meaningsPrompt({
      ...lishmor,
      dictionaryDefinitions: [
        { english: 'to guard', isCovered: true },
        { english: '(by extension) to keep', isCovered: false, preposition: 'את' },
      ],
    });
    expect(user).toContain(
      '\n1. to guard — covered\n2. (by extension) to keep — the learner chose את\n',
    );
  });

  test.each([
    ['noun', 'Noun'],
    ['verb', 'Verb'],
    ['adjective', 'Adjective'],
    ['adverb', 'Adverb'],
    ['preposition', 'Preposition'],
    ['phrase', 'Phrase'],
    ['other', 'Word'],
  ] as const)(
    'gives Claude every rule for the part of speech, and what to call it: %s',
    (partOfSpeech, name) => {
      const { system, user } = meaningsPrompt({ ...kelev, partOfSpeech });
      expect(user.split('\n')[0]).toBe(`${name}: כלב`);
      const { called, ...rules } = MEANING_RULES[partOfSpeech];
      const expected = [`one ${called}.`, `about the ${called}.`, ...Object.values(rules).flat()];
      expect(expected.filter((rule) => !system.includes(rule))).toEqual([]);
    },
  );

  test('gives a verb the help the learner reads, and the rules its examples follow', () => {
    const { system } = meaningsPrompt(lishmor);
    expect(system).toContain(VERB_MEANING_PREPOSITION_HELP.lead);
    for (const line of VERB_MEANING_PREPOSITION_HELP.cases) expect(system).toContain(`- ${line}`);
    expect(system).toContain(PREPOSITION_RULES);
  });

  describe('with a word that isn’t a verb', () => {
    const others = PARTS_OF_SPEECH.filter((partOfSpeech) => partOfSpeech !== 'verb');

    test('lists the learner’s lines without a preposition', () => {
      expect(meaningsPrompt(kelev).user).toBe(
        [
          'Noun: כלב',
          'With niqqud: כֶּלֶב',
          'Dictionary definitions:',
          ...kelev.dictionaryDefinitions.map(({ english }, index) => `${index + 1}. ${english}`),
          'The learner’s lines:',
          '1. dog',
        ].join('\n'),
      );
    });

    test.each(others)('gives Claude none of a verb’s rules, for %s', (partOfSpeech) => {
      const { system } = meaningsPrompt({ ...kelev, partOfSpeech });
      expect(system).not.toMatch(/\bverbs?\b|“to [a-z]|\p{Script=Hebrew}|`note`|undefined/u);
      if (partOfSpeech !== 'preposition') expect(system).not.toMatch(/preposition/);
    });

    test.each(others)('asks for no preposition or note, for %s', (partOfSpeech) => {
      const { schema } = meaningsPrompt({ ...kelev, partOfSpeech });
      expect(JSON.stringify(z.toJSONSchema(schema))).not.toMatch(/preposition|note/);
    });
  });

  describe('with the dictionary’s prepositions', () => {
    test('names them for the whole verb', () => {
      const { user } = meaningsPrompt({ ...lishmor, dictionaryPrepositions: ['ל'] });
      expect(user).toContain(
        'Prepositions the dictionary names for the verb, though not for which meaning: ל',
      );
    });
  });

  describe('with nothing but the verb and a line', () => {
    test('leaves out the niqqud and the meanings', () => {
      const { user } = meaningsPrompt({ ...lishmor, wordPointed: ' ', dictionaryDefinitions: [] });
      expect(user).toBe('Verb: לשמור\nThe learner’s lines:\n1. to keep, guard [not chosen]');
    });
  });

  describe('with no lines yet', () => {
    test('says so', () => {
      expect(meaningsPrompt({ ...lishmor, meanings: [] }).user).toMatch(
        /\nThe learner has written no lines yet\.$/,
      );
    });
  });
});

describe('toMeaningSuggestions', () => {
  test('turns Claude’s numbers into indices from 0, and trims what it keeps', () => {
    expect(
      toMeaningSuggestions(
        {
          meanings: [
            answerLine({ from: 1, english: ' to keep, guard ', note: ' ok ' }),
            answerLine({ definitions: [3], english: ' to save ' }),
          ],
        },
        lishmor,
      ),
    ).toEqual({
      meanings: [
        {
          english: 'to keep, guard',
          preposition: 'את',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
          note: 'ok',
        },
        { english: 'to save', preposition: 'את', fromDefinitionIndices: [2] },
      ],
    });
  });

  describe('an answer with no prepositions', () => {
    test('is meanings with none', () => {
      const { preposition: _, note: __, ...dog } = answerLine({ definitions: [1], english: 'dog' });
      expect(toMeaningSuggestions({ meanings: [dog] }, kelev).meanings).toEqual([
        { english: 'dog', fromDefinitionIndices: [0] },
      ]);
    });
  });

  describe('a `from` that names none of the rows', () => {
    test.each([0, 2])('is a meaning Claude added, for %i', (from) => {
      expect(toMeaningSuggestions({ meanings: [answerLine({ from })] }, lishmor).meanings).toEqual([
        { english: 'to keep', preposition: 'את', fromDefinitionIndices: [] },
      ]);
    });
  });

  describe('definitions that name none of the dictionary’s, or one twice', () => {
    test('leaves them out', () => {
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ definitions: [0, 2, 4, 2] })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a covered definition', () => {
    const covered: MeaningsRequest = {
      ...lishmor,
      dictionaryDefinitions: [
        { english: 'to guard', isCovered: true },
        { english: '(by extension) to keep', isCovered: false },
      ],
    };

    test('is left out, with a meaning drawn from nothing else', () => {
      expect(
        toMeaningSuggestions(
          {
            meanings: [
              answerLine({ from: 1, definitions: [1] }),
              answerLine({ definitions: [1], english: 'to guard' }),
              answerLine({ definitions: [1, 2], english: 'to hold on to' }),
            ],
          },
          covered,
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
        { english: 'to hold on to', preposition: 'את', fromDefinitionIndices: [1] },
      ]);
    });
  });

  describe('a meaning of both a row and definitions', () => {
    test('is the row’s, which covers them and needs no wording for each', () => {
      const separately = [
        { definition: 1, english: 'to guard' },
        { definition: 2, english: 'to keep' },
      ];
      expect(
        toMeaningSuggestions(
          { meanings: [answerLine({ from: 1, definitions: [1, 2], separately })] },
          lishmor,
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [0, 1] },
      ]);
    });
  });

  describe('a meaning that combines definitions', () => {
    test('keeps each one’s separate wording that names one of them and passes the guards', () => {
      expect(
        toMeaningSuggestions(
          {
            meanings: [
              answerLine({
                definitions: [1, 2],
                separately: [
                  { definition: 1, english: ' to guard ' },
                  { definition: 2, english: 'to keep את' },
                  { definition: 3, english: 'to save' },
                ],
              }),
            ],
          },
          lishmor,
        ).meanings,
      ).toEqual([
        {
          english: 'to keep',
          preposition: 'את',
          fromDefinitionIndices: [0, 1],
          separately: [{ definitionIndex: 0, english: 'to guard' }],
        },
      ]);
    });

    test('needs no separate wording for one definition', () => {
      const separately = [{ definition: 2, english: 'to keep' }];
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ definitions: [2], separately })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a meaning that repeats an earlier one’s English and preposition', () => {
    test('folds into the earlier one, which is drawn from the definitions of both', () => {
      expect(
        toMeaningSuggestions(
          {
            meanings: [
              answerLine({ definitions: [1], note: 'first' }),
              answerLine({ english: ' to keep ', definitions: [2, 1], note: 'second' }),
            ],
          },
          lishmor,
        ).meanings,
      ).toEqual([
        {
          english: 'to keep',
          preposition: 'את',
          fromDefinitionIndices: [0, 1],
          note: 'first',
        },
      ]);
    });

    test('stays where its preposition differs, since a row tells the two apart', () => {
      expect(
        toMeaningSuggestions(
          { meanings: [answerLine(), answerLine({ preposition: 'על' })] },
          lishmor,
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromDefinitionIndices: [] },
        { english: 'to keep', preposition: 'על', fromDefinitionIndices: [] },
      ]);
    });
  });

  describe('English that fails a guard', () => {
    test.each([
      ['Hebrew', 'to keep את'],
      ['markup', 'to keep <b>'],
    ])('drops the meaning, for %s', (_, english) => {
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ english })] }, lishmor).meanings,
      ).toEqual([]);
    });
  });

  describe('a note that fails a guard', () => {
    test('leaves it off', () => {
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ note: 'a <b>bold</b> note' })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [] }]);
    });
  });
});

describe('a rewording', () => {
  test.each<[string, Partial<AnswerLine>, string | undefined]>([
    ['of one of the learner’s lines, trimmed', { from: 1, rewording: ' to guard ' }, 'to guard'],
    [
      'of a definition, which `english` words',
      { definitions: [1], rewording: 'to guard' },
      undefined,
    ],
    ['that fails a guard', { from: 1, rewording: 'to <b>guard</b>' }, undefined],
  ])('is kept only for a line: %s', (_, line, expected) => {
    const { meanings } = toMeaningSuggestions({ meanings: [answerLine(line)] }, lishmor);
    expect(meanings[0]?.rewording).toBe(expected);
  });
});

describe('an image search', () => {
  test.each<[string, string, string | undefined]>([
    ['trimmed', ' dog on leash ', 'dog on leash'],
    ['left off where its phrase fails a guard', 'dog כלב', undefined],
  ])('is %s', (_, phrase, expected) => {
    const line = answerLine({ imageSearch: { phrase, replacesEnglish: false } });
    const { meanings } = toMeaningSuggestions({ meanings: [line] }, lishmor);
    expect(meanings[0]?.imageSearch).toEqual(
      expected === undefined ? undefined : { phrase: expected, replacesEnglish: false },
    );
  });
});

describe('suggestMeanings', () => {
  test('sends the prompt, and answers with Claude’s meanings of a row, each pointing at it', async () => {
    // As the reply was captured, with no entry picked.
    const withoutEntry: MeaningsRequest = { ...lishmor, dictionaryDefinitions: [] };
    const { create } = fakeClaude(meaningsLishmor);
    expect(await suggestMeanings(withoutEntry, { create })).toEqual({
      meanings: [
        {
          english: 'to keep, guard',
          preposition: 'את',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
          note: 'In the sense “guard”, על is at least as common: שומר על הבית.',
        },
        {
          english: 'to look after, protect, guard',
          preposition: 'על',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
        },
        {
          english: 'to save, keep (for someone)',
          preposition: 'ל',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
        },
      ],
    });
    const { system, user } = meaningsPrompt(withoutEntry);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ system, messages: [{ role: 'user', content: user }] }),
    );
  });

  test('answers with a noun’s meanings, which have no preposition', async () => {
    const asCaptured: MeaningsRequest = { ...kelev, meanings: [] };
    expect(await suggestMeanings(asCaptured, fakeClaude(meaningsKelev))).toEqual({
      meanings: [
        { english: 'dog', fromDefinitionIndices: [0] },
        { english: '(derogatory) scoundrel, bastard', fromDefinitionIndices: [1] },
      ],
    });
  });
});
