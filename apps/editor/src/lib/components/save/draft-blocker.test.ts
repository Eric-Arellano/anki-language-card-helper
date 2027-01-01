import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { pickEntry } from '@anki-hebrew/card/entry/entry-pick.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { describe, expect, test } from 'vitest';
import { draftBlocker } from './draft-blocker.ts';

const ankiSetup = { makesDeck: false, hasAddedWord: true };

describe('draftBlocker', () => {
  describe('for a word whose plural Wiktionary lists two of', () => {
    const blank = emptyCardDraft();
    const { inputs, picked } = pickEntry(blank.inputs, realEntry('כנף', 'noun'), {
      onlyBlanks: false,
    });
    const draft = { ...blank, inputs };
    const noHint = { isMissing: false, isPending: false };

    test('needs the plural, after what is starred and before the reading hint', () => {
      const withoutWord = {
        ...draft,
        inputs: { ...inputs, word: '' },
      };
      expect(draftBlocker(withoutWord, picked, ankiSetup, { ...noHint, isMissing: true })).toEqual({
        kind: 'needed',
        inputs: [
          { input: 'word', name: 'Hebrew word without niqqud' },
          { input: 'plural', name: 'plural' },
          { input: 'readingHint', name: 'reading hint' },
        ],
      });
    });

    test('needs nothing once the learner wants neither', () => {
      const declined = { ...picked, declinedForms: ['plural' as const] };
      expect(draftBlocker(draft, declined, ankiSetup, noHint)).toBeUndefined();
    });

    test('needs nothing when it was opened from the deck, with no entry picked', () => {
      expect(draftBlocker(draft, undefined, ankiSetup, noHint)).toBeUndefined();
    });
  });
});
