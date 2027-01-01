import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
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
      examples:
        '<bdi lang="he">ה<b>כלב</b> שלי גדולה ונחמדה.</bdi><span class="sep"> — </span>' +
        '<span lang="en">My dog is big and nice.</span>',
      comments: 'כלב is feminine in spoken Hebrew.',
    },
  },
  homographs: [],
  faults: [{ field: 'examples' }, { field: 'comments' }],
};

const answer = await checkNote(planted.request, [], fakeClaude(checkKelevPlanted));

function problemsWith(faults: CheckCase['faults']): string[] {
  return gradeCheck({ ...planted, faults }, answer).problems;
}

describe('gradeCheck', () => {
  test('passes an answer that faults just the planted fields, and lists it to read', () => {
    expect(gradeCheck(planted, answer)).toEqual({
      problems: [],
      lines: [
        'kelev:',
        '  examples: כלב is masculine, so the adjectives must be masculine: גדול ונחמד, not ' +
          'גדולה ונחמדה. → הכלב שלי גדול ונחמד. — My dog is big and nice.',
        '  comments: כלב is masculine in spoken Hebrew too; a female dog is כלבה. → כלב is ' +
          'masculine; a female dog is כלבה.',
      ],
    });
  });

  test('lists a finding that has no rewrite', () => {
    const findings = [{ field: 'gender', problem: 'Wrong.' }] as const;
    expect(gradeCheck(planted, { findings: [...findings] }).lines).toEqual([
      'kelev:',
      '  gender: Wrong. → ',
    ]);
  });

  test('names each planted field the answer missed', () => {
    expect(problemsWith([...planted.faults, { field: 'gender' }, { field: 'meanings' }])).toEqual([
      'MISSED kelev: gender, meanings',
    ]);
  });

  test('passes a rewrite that holds the one right fix, and names one that doesn’t', () => {
    expect(
      problemsWith([
        { field: 'examples', fix: 'הכלב שלי גדול ונחמד.' },
        { field: 'comments', fix: 'כלב is feminine' },
      ]),
    ).toEqual([
      'WRONG FIX kelev: comments: כלב is masculine; a female dog is כלבה., not כלב is feminine',
    ]);
  });

  test('names a finding that has no rewrite where there is one right fix', () => {
    const faults: CheckCase['faults'] = [{ field: 'gender', fix: 'm' }];
    const findings = [{ field: 'gender', problem: 'Wrong.' }] as const;
    expect(gradeCheck({ ...planted, faults }, { findings: [...findings] }).problems).toEqual([
      'WRONG FIX kelev: gender: no rewrite, not m',
    ]);
  });

  test('names a finding beyond the planted ones', () => {
    expect(problemsWith([{ field: 'examples' }])).toEqual([
      'ALSO kelev: comments: כלב is masculine in spoken Hebrew too; a female dog is כלבה.',
    ]);
  });

  test('calls every finding on a clean note a false alarm', () => {
    const problems = problemsWith([]);
    expect(problems.map((problem) => problem.split(':', 2).join(':'))).toEqual([
      'FALSE ALARM kelev: examples',
      'FALSE ALARM kelev: comments',
    ]);
  });
});
