import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import { describe, expect, test } from 'vitest';
import { draftFromNote } from './note/from-note.ts';
import { blankTrickyForm, isBlankTrickyForm, makesCard, takesTrickyForms } from './tricky-forms.ts';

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

describe('a tricky form', () => {
  const [{ prompt, answer, images }] = draftFromNote(realNote('כלב')).trickyForms;

  test.each([
    { name: 'nothing', parts: {}, blank: true, card: false },
    { name: 'only spaces', parts: { prompt: ' \n', answer: ' ' }, blank: true, card: false },
    { name: 'only a prompt', parts: { prompt }, blank: false, card: false },
    { name: 'only an answer', parts: { answer }, blank: false, card: false },
    { name: 'only an image', parts: { images }, blank: false, card: false },
    { name: 'a prompt and an answer', parts: { prompt, answer }, blank: false, card: true },
    { name: 'an image and an answer', parts: { images, answer }, blank: false, card: true },
  ])('with $name', ({ parts, blank, card }) => {
    const trickyForm = { ...blankTrickyForm(), ...parts };
    expect(isBlankTrickyForm(trickyForm)).toBe(blank);
    expect(makesCard(trickyForm)).toBe(card);
  });
});
