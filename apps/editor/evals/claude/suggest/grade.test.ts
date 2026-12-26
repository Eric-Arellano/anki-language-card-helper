import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { suggest } from '#lib/ai/suggest.ts';
import { SEFER_HOMOGRAPHS } from '../homographs.ts';
import type { SuggestCase } from './cases.ts';
import { gradeSuggestions } from './grade.ts';

const sefer: SuggestCase = {
  request: {
    word: 'ספר',
    pointed: 'סֵפֶר',
    partOfSpeech: 'noun',
    meanings: [{ english: 'book' }],
    forms: [],
  },
  homographs: SEFER_HOMOGRAPHS,
};

// Claude left the writing hint blank.
const answer = await suggest(sefer.request, sefer.homographs, fakeClaude(suggestSefer));

describe('gradeSuggestions', () => {
  test('lists the answer to read, with nothing wrong where the case expects nothing', () => {
    expect(gradeSuggestions(sefer, answer)).toEqual({
      problems: [],
      lines: [
        'ספר:',
        "  אני קורא ספר מעניין | I'm reading an interesting book",
        '  ספר בישול | cookbook',
        '  הספרים על המדף | the books are on the shelf',
        '  Writing hint: (none)',
        '  Reading hint: קראתי ספר',
      ],
    });
  });

  test('passes a blank writing hint where one should be', () => {
    expect(gradeSuggestions({ ...sefer, writingHint: 'blank' }, answer).problems).toEqual([]);
  });

  test('names a writing hint that is missing', () => {
    expect(gradeSuggestions({ ...sefer, writingHint: 'written' }, answer).problems).toEqual([
      'MISSED ספר: writing hint',
    ]);
  });

  test('names a writing hint that should be blank', () => {
    const written = { ...answer, writingHint: 'something you read' };
    expect(gradeSuggestions({ ...sefer, writingHint: 'blank' }, written).problems).toEqual([
      'UNWANTED ספר: writing hint: something you read',
    ]);
  });
});
