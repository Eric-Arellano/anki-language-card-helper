import { type FieldKey, fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { checkNote } from '#lib/ai/check.ts';
import type { CheckCase } from './cases.ts';
import { gradeCheck } from './grade.ts';

// The mistakes that the recorded reply faults, planted in the real note.
const planted: CheckCase = {
  name: 'kelev',
  request: {
    partOfSpeech: 'noun',
    fields: {
      ...fromAnkiFields(realNote('כלב')),
      writingHint: 'the animal that barks, called כלב',
      examples:
        '<bdi lang="he">ה<b>כלב</b> שלי גדולה ונחמדה.</bdi><span class="sep"> — </span>' +
        '<span lang="en">My dog is big and nice.</span>',
      comments: 'כלב is feminine in spoken Hebrew.',
    },
  },
  homographs: [],
  faults: ['writingHint', 'examples', 'comments'],
};

async function problemsWith(faults: FieldKey[]): Promise<string[]> {
  const answer = await checkNote(planted.request, [], fakeClaude(checkKelevPlanted));
  return gradeCheck({ ...planted, faults }, answer).problems;
}

describe('gradeCheck', () => {
  test('passes an answer that faults just the planted fields', async () => {
    expect(await problemsWith(planted.faults)).toEqual([]);
  });

  test('names each planted field the answer missed', async () => {
    expect(await problemsWith([...planted.faults, 'gender', 'meanings'])).toEqual([
      'MISSED kelev: gender, meanings',
    ]);
  });

  test('names a finding beyond the planted ones', async () => {
    expect(await problemsWith(['writingHint', 'examples'])).toEqual([
      'ALSO kelev: comments: The note is wrong: כלב is masculine, and the female dog is כלבה.',
    ]);
  });

  test('calls every finding on a clean note a false alarm', async () => {
    const problems = await problemsWith([]);
    expect(problems.map((problem) => problem.split(':', 2).join(':'))).toEqual([
      'FALSE ALARM kelev: writingHint',
      'FALSE ALARM kelev: examples',
      'FALSE ALARM kelev: comments',
    ]);
  });
});
