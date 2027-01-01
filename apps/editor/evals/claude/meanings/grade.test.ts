import type {
  DefinitionAsked,
  MeaningsRequest,
  SuggestedMeaning,
} from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import meaningsYashav from '@anki-hebrew/tests/fixtures/claude/meanings-yashav.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { suggestMeanings } from '#lib/ai/meanings.ts';
import type { MeaningsCase } from './cases.ts';
import { gradeMeanings } from './grade.ts';

const request: MeaningsRequest = {
  partOfSpeech: 'verb',
  word: 'לשבת',
  wordPointed: 'לָשֶׁבֶת',
  meanings: [],
  dictionaryDefinitions: [
    'to sit, to be in a position with the torso upright and the legs supported',
    'to sit, to move into such a position',
    'to settle, to establish a residence',
  ].map((english) => ({ english, isCovered: false })),
  dictionaryPrepositions: [],
};

// What the recorded reply gets right.
const lashevet: MeaningsCase = {
  name: 'lashevet',
  request,
  expected: [{ meaning: 'sit', takes: ['none'] }],
  reworded: [],
  combined: [[0, 1]],
  covered: [],
  once: [],
  uncommon: [2],
};

const recorded = await suggestMeanings(request, fakeClaude(meaningsYashav));
// The reply was recorded before Claude was asked for image searches.
const answer = {
  meanings: recorded.meanings.map((meaning) => ({
    ...meaning,
    imageSearch: { phrase: 'person sitting on chair', replacesEnglish: false },
  })),
};

function problemsWith(expectations: Partial<MeaningsCase>): string[] {
  return gradeMeanings({ ...lashevet, ...expectations }, answer).problems;
}

/** What is wrong once a copy with each of `changes` takes the place of the answer's “to sit, sit down”. */
function problemsWithFirst(
  changes: Partial<SuggestedMeaning>[],
  expectations: Partial<MeaningsCase> = {},
): string[] {
  const meanings = answer.meanings.flatMap((meaning, index) =>
    index === 0 ? changes.map((change) => ({ ...meaning, ...change })) : [meaning],
  );
  return gradeMeanings({ ...lashevet, ...expectations }, { meanings }).problems;
}

describe('gradeMeanings', () => {
  test('passes a right answer, and lists it to read', () => {
    expect(gradeMeanings(lashevet, answer)).toEqual({
      problems: [],
      lines: [
        'lashevet:',
        '  to sit, sit down [none] from definition 1, definition 2 | The seat often follows with ' +
          'על (“on”), as in ישבתי על הכיסא, but that only says where.',
        '    pictures of “person sitting on chair”, not needed',
        '    1: to be sitting',
        '    2: to sit down',
        '  to work on, spend time on (a task) [על] from ',
        '    pictures of “person sitting on chair”, not needed',
        '  (formal) to settle, dwell [ב] from definition 3',
        '    pictures of “person sitting on chair”, not needed',
      ],
    });
  });

  test('names a meaning the answer lacks', () => {
    expect(problemsWith({ expected: [{ meaning: 'stand', takes: ['none'] }] })).toEqual([
      'MISSING lashevet: no meaning with “stand”',
    ]);
  });

  test('names a wrong preposition', () => {
    expect(problemsWith({ expected: [{ meaning: 'sit', takes: ['על'] }] })).toEqual([
      'WRONG lashevet: “to sit, sit down” takes none',
    ]);
  });

  test('names a meaning whose English isn’t worded as it should be', () => {
    expect(problemsWith({ expected: [{ meaning: 'sit', wording: /sit down/ }] })).toEqual([]);
    expect(problemsWith({ expected: [{ meaning: 'sit', wording: /\(/ }] })).toEqual([
      'WORDING lashevet: “to sit, sit down”',
    ]);
  });

  test('names an image search that is used where the English finds pictures, or the reverse', () => {
    expect(problemsWith({ expected: [{ meaning: 'sit', pictures: 'byEnglish' }] })).toEqual([]);
    expect(problemsWith({ expected: [{ meaning: 'sit', pictures: 'byPhrase' }] })).toEqual([
      'WRONG SEARCH lashevet: “to sit, sit down” or “person sitting on chair”',
    ]);
  });

  test('names an image search that is missing, or longer than six words', () => {
    const phrase = 'person sitting on a chair at home';
    expect(problemsWithFirst([{ imageSearch: undefined }])).toEqual([
      'NO SEARCH lashevet: “to sit, sit down”',
    ]);
    expect(problemsWithFirst([{ imageSearch: { phrase, replacesEnglish: false } }])).toEqual([
      `LONG SEARCH lashevet: “${phrase}”`,
    ]);
  });

  test('names definitions that should have combined, and ones that shouldn’t', () => {
    expect(problemsWith({ combined: [[1, 2]] })).toEqual([
      'APART lashevet: definitions 2, 3',
      'COMBINED lashevet: “to sit, sit down”',
    ]);
    expect(problemsWith({ combined: [[0, 1, 2]] })).toEqual([
      'APART lashevet: definitions 1, 2, 3',
      'COMBINED lashevet: “to sit, sit down”',
    ]);
  });

  test('allows a combination only when each of its definitions has a meaning alone too', () => {
    const [first, second] = [0, 1].map((index) => ({
      english: 'to sit',
      fromDefinitionIndices: [index],
    }));
    expect(problemsWithFirst([{}, { ...first }, { ...second }], { combined: [] })).toEqual([]);
    expect(problemsWithFirst([{}, { ...second }], { combined: [] })).toEqual([
      'COMBINED lashevet: “to sit, sit down”',
    ]);
  });

  test('names a combination with no wording for each definition alone', () => {
    const meanings = answer.meanings.map(({ separately: _, ...meaning }) => meaning);
    expect(gradeMeanings(lashevet, { meanings }).problems).toEqual([
      'NOT SEPARATELY lashevet: “to sit, sit down”',
    ]);
  });

  test('names an uncommon meaning with no label, or before an everyday one', () => {
    expect(problemsWith({ uncommon: [0] })).toEqual([
      'UNLABELED lashevet: “to sit, sit down”',
      'TOO EARLY lashevet: “to sit, sit down”',
    ]);
  });

  test('names a definition that should have come first', () => {
    expect(problemsWith({ first: 0 })).toEqual([]);
    expect(problemsWith({ first: 2 })).toEqual(['NOT FIRST lashevet: definition 3']);
  });

  test('names a wording of more than ten words, unless it is the learner’s own', () => {
    const words = (request.dictionaryDefinitions[0]?.english ?? '').split(' ');
    const long = words.slice(0, 11).join(' ');
    expect(problemsWithFirst([{ english: words.slice(0, 10).join(' ') }])).toEqual([]);
    expect(problemsWithFirst([{ english: long }])).toEqual([`LONG lashevet: “${long}”`]);
    expect(
      problemsWithFirst([{ english: long, fromRowIndex: 0 }], { combined: [], covered: [0, 1] }),
    ).toEqual([]);
  });

  test('names a meaning added to a word that isn’t a verb', () => {
    expect(problemsWith({ request: { ...request, partOfSpeech: 'noun' } })).toEqual([
      'ADDED lashevet: “to work on, spend time on (a task)”',
    ]);
  });

  test('names a definition the answer skips', () => {
    const meanings = answer.meanings.slice(0, 2);
    expect(gradeMeanings(lashevet, { meanings }).problems).toEqual([
      'SKIPPED lashevet: “to settle, to establish a residence”',
    ]);
    const dictionaryDefinitions = request.dictionaryDefinitions.map(({ english }, index) => ({
      english,
      isCovered: index === 2,
    }));
    const covered = { ...lashevet, request: { ...request, dictionaryDefinitions } };
    expect(gradeMeanings(covered, { meanings }).problems).toEqual([]);
  });

  test('names a meaning that repeats another’s English with the same preposition', () => {
    const again = { english: 'to sit down, be seated', fromDefinitionIndices: [] };
    const expectations = { expected: [], once: ['sit down'] };
    expect(problemsWithFirst([{}, again], expectations)).toEqual([
      'REPEATED lashevet: “to sit down, be seated”',
    ]);
    expect(problemsWithFirst([{}, { ...again, preposition: 'על' }], expectations)).toEqual([]);
  });

  test('names a definition that a line of the learner’s covers, unless it may', () => {
    const typed = {
      request: { ...request, meanings: [{ english: 'to sit, sit down' }] },
      combined: [],
    };
    const row = [{ fromRowIndex: 0 }];
    expect(problemsWithFirst(row, { ...typed, covered: [0, 1] })).toEqual([]);
    expect(problemsWithFirst(row, { ...typed, covered: [0] })).toEqual([
      'HIDDEN lashevet: “to sit, to move into such a position”',
    ]);
  });

  test('names a preposition the learner chose that the answer overrides', () => {
    const dictionaryDefinitions = request.dictionaryDefinitions.map(
      ({ english }, index): DefinitionAsked =>
        index === 2
          ? { english, isCovered: false, preposition: 'את' }
          : { english, isCovered: false },
    );
    expect(problemsWith({ request: { ...request, dictionaryDefinitions } })).toEqual([
      'OVERRODE lashevet: את for “to settle, to establish a residence”',
    ]);
  });

  test('names a line of the learner’s that the answer rewords, or gives without pointing at it', () => {
    function lineOf(english: string) {
      return { request: { ...request, meanings: [{ english }] }, covered: [0, 1] };
    }
    const row = { fromRowIndex: 0 };
    expect(problemsWithFirst([row], { ...lineOf('to sit'), combined: [] })).toEqual([
      'REWORDED lashevet: “to sit”',
    ]);
    expect(problemsWithFirst([{}], lineOf('to sit, sit down'))).toEqual([
      'REWORDED lashevet: “to sit, sit down”',
    ]);
  });

  test('lists a noun’s line without a preposition', () => {
    const kelev: MeaningsCase = {
      name: 'kelev',
      request: {
        partOfSpeech: 'noun',
        word: 'כלב',
        wordPointed: 'כֶּלֶב',
        meanings: [{ english: 'dog' }],
        dictionaryDefinitions: [],
        dictionaryPrepositions: [],
      },
      expected: [],
      reworded: [],
      combined: [],
      covered: [],
      once: [],
      uncommon: [],
    };
    const imageSearch = { phrase: 'dog', replacesEnglish: false };
    const meanings = [{ english: 'dog', fromRowIndex: 0, fromDefinitionIndices: [], imageSearch }];
    expect(gradeMeanings(kelev, { meanings })).toEqual({
      problems: [],
      lines: ['kelev:', '  dog from line 1', '    pictures of “dog”, not needed'],
    });
  });

  test('names a line Claude should have worded better, and one it shouldn’t', () => {
    const lines: Partial<MeaningsCase> = {
      request: { ...request, meanings: [{ english: 'to sit' }] },
      expected: [],
      combined: [],
      uncommon: [],
    };
    const row = { english: 'to sit', fromRowIndex: 0, fromDefinitionIndices: [0, 1, 2] };
    function rewordingProblems(rewording: string | undefined, reworded: number[]) {
      const meaning = { ...row, ...(rewording && { rewording }) };
      return gradeMeanings(
        { ...lashevet, ...lines, reworded },
        { meanings: [meaning] },
      ).problems.filter((problem) => /^(LEFT POOR|NITPICKED)/.test(problem));
    }
    expect(rewordingProblems(undefined, [0])).toEqual(['LEFT POOR lashevet: “to sit”']);
    expect(rewordingProblems('to be seated', [])).toEqual(['NITPICKED lashevet: “to sit”']);
    expect(rewordingProblems('to be seated', [0])).toEqual([]);
  });
});
