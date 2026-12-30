import type { DefinitionAsked, MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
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
  pointed: 'לָשֶׁבֶת',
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
  combined: [[0, 1]],
  uncommon: [2],
};

const answer = await suggestMeanings(request, fakeClaude(meaningsYashav));

function problemsWith(expectations: Partial<MeaningsCase>): string[] {
  return gradeMeanings({ ...lashevet, ...expectations }, answer).problems;
}

describe('gradeMeanings', () => {
  test('passes a right answer, and lists it to read', () => {
    expect(gradeMeanings(lashevet, answer)).toEqual({
      problems: [],
      lines: [
        'lashevet:',
        '  to sit, sit down [none] from definition 1, definition 2 | The seat often follows with ' +
          'על (“on”), as in ישבתי על הכיסא, but that only says where.',
        '    1: to be sitting',
        '    2: to sit down',
        '  to work on, spend time on (a task) [על] from ',
        '  (formal) to settle, dwell [ב] from definition 3',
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

  test('names definitions that should have combined, and ones that shouldn’t', () => {
    expect(problemsWith({ combined: [[1, 2]] })).toEqual([
      'APART lashevet: definitions 2, 3',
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

  test('names a wording too long for a card', () => {
    const long = request.dictionaryDefinitions[0]?.english ?? '';
    const [sit, ...rest] = answer.meanings;
    const meanings = [{ ...sit, english: long, fromDefinitionIndices: [0, 1] }, ...rest];
    expect(gradeMeanings({ ...lashevet, expected: [] }, { meanings }).problems).toContain(
      `LONG lashevet: “${long}”`,
    );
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

  test('names a line of the learner’s that the answer rewords', () => {
    expect(problemsWith({ request: { ...request, meanings: [{ english: 'to sit' }] } })).toEqual([
      'REWORDED lashevet: “to sit”',
    ]);
  });
});
