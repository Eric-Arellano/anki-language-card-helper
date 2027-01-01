import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { emptyCardDraft } from './draft.ts';
import { draftFromNote } from './note/from-note.ts';
import { blankTrickyForm, takesTrickyForms, trickyFormsUsed } from './tricky-forms.ts';

describe('takesTrickyForms', () => {
  test.each([
    ['noun', true],
    ['other', true],
    ['adverb', false],
    [undefined, false],
  ] as const)('for %s is %s', (partOfSpeech, takes) => {
    expect(takesTrickyForms(partOfSpeech)).toBe(takes);
  });
});

describe('trickyFormsUsed', () => {
  const kelev = draftFromNote(realNote('כלב')).trickyForms;
  const [{ prompt, answer, images }] = kelev;
  const blank = blankTrickyForm();

  test('counts the tricky form a note holds', () => {
    expect(trickyFormsUsed(kelev)).toBe(1);
  });

  test('counts none for a note whose tricky forms are blank', () => {
    expect(trickyFormsUsed(draftFromNote(realNote('חתול')).trickyForms)).toBe(0);
  });

  test('counts none for a new card, or for only spaces', () => {
    expect(trickyFormsUsed(emptyCardDraft().trickyForms)).toBe(0);
    expect(trickyFormsUsed([{ ...blank, prompt: ' \n' }, blank])).toBe(0);
  });

  test.each([
    ['a prompt', { prompt }],
    ['an answer', { answer }],
    ['an image', { images }],
  ])('counts one with only %s', (_, part) => {
    expect(trickyFormsUsed([{ ...blank, ...part }, blank])).toBe(1);
  });

  test('counts the blank first before a second in use', () => {
    expect(trickyFormsUsed([blank, { ...blank, answer }])).toBe(2);
  });

  test('counts both when both are in use', () => {
    expect(
      trickyFormsUsed([
        { ...blank, prompt },
        { ...blank, answer },
      ]),
    ).toBe(2);
  });
});
