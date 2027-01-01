import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { emptyCardDraft } from './draft.ts';
import { draftFromNote } from './note/from-note.ts';
import { trickyFormsUsed } from './tricky-forms.ts';

describe('trickyFormsUsed', () => {
  const kelev = draftFromNote(realNote('כלב'));
  const { media } = emptyCardDraft();

  test('counts the tricky form a note holds', () => {
    expect(trickyFormsUsed(kelev)).toBe(1);
  });

  test('counts none for a note whose tricky forms are blank', () => {
    expect(trickyFormsUsed(draftFromNote(realNote('חתול')))).toBe(0);
  });

  test('counts none for a new card, or for only spaces', () => {
    expect(trickyFormsUsed(emptyCardDraft())).toBe(0);
    expect(trickyFormsUsed({ edits: { trickyForm1Prompt: ' \n' }, media })).toBe(0);
  });

  test.each(['trickyForm1Prompt', 'trickyForm1Answer'] as const)(
    'counts one with only %s',
    (field) => {
      expect(trickyFormsUsed({ edits: { [field]: kelev.edits[field] }, media })).toBe(1);
    },
  );

  test('counts one with only an image', () => {
    expect(trickyFormsUsed({ edits: {}, media: kelev.media })).toBe(1);
  });

  test('counts the blank first before a second in use', () => {
    expect(
      trickyFormsUsed({ edits: { trickyForm2Answer: kelev.edits.trickyForm1Answer }, media }),
    ).toBe(2);
  });

  test('counts both when both are in use', () => {
    const { trickyForm1Prompt, trickyForm1Answer } = kelev.edits;
    expect(
      trickyFormsUsed({
        edits: { trickyForm1Prompt, trickyForm2Answer: trickyForm1Answer },
        media,
      }),
    ).toBe(2);
  });
});
