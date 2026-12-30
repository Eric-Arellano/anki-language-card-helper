import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { emptyCardDraft } from './draft.ts';
import { draftFromNote } from './from-note.ts';
import { variantsUsed } from './variants.ts';

describe('variantsUsed', () => {
  const kelev = draftFromNote(realNote('כלב'));
  const { media } = emptyCardDraft();

  test('counts the variant a note holds', () => {
    expect(variantsUsed(kelev)).toBe(1);
  });

  test('counts none for a note whose variants are blank', () => {
    expect(variantsUsed(draftFromNote(realNote('חתול')))).toBe(0);
  });

  test('counts none for a new card, or for only spaces', () => {
    expect(variantsUsed(emptyCardDraft())).toBe(0);
    expect(variantsUsed({ edits: { variant1Prompt: ' \n' }, media })).toBe(0);
  });

  test.each(['variant1Prompt', 'variant1Answer'] as const)('counts one with only %s', (field) => {
    expect(variantsUsed({ edits: { [field]: kelev.edits[field] }, media })).toBe(1);
  });

  test('counts one with only an image', () => {
    expect(variantsUsed({ edits: {}, media: kelev.media })).toBe(1);
  });

  test('counts the blank first before a second in use', () => {
    expect(variantsUsed({ edits: { variant2Answer: kelev.edits.variant1Answer }, media })).toBe(2);
  });

  test('counts both when both are in use', () => {
    const { variant1Prompt, variant1Answer } = kelev.edits;
    expect(variantsUsed({ edits: { variant1Prompt, variant2Answer: variant1Answer }, media })).toBe(
      2,
    );
  });
});
