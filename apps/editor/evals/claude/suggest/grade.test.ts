import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { suggest } from '#lib/ai/suggest.ts';
import { gradeSuggestions } from './grade.ts';

const sefer: SuggestRequest = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }],
  forms: [],
  examples: [],
};

describe('gradeSuggestions', () => {
  test('lists the answer to read, with nothing wrong', async () => {
    expect(gradeSuggestions(sefer, await suggest(sefer, fakeClaude(suggestSefer)))).toEqual({
      problems: [],
      lines: [
        'ספר:',
        "  אני קורא ספר מעניין | I'm reading an interesting book",
        '  ספר בישול | cookbook',
        '  הספרים על המדף | the books are on the shelf',
      ],
    });
  });

  test('lists only the word when Claude wrote no examples', () => {
    expect(gradeSuggestions(sefer, {}).lines).toEqual(['ספר:']);
  });
});
