import { describe, expect, test } from 'vitest';
import { inputName, wordLabel } from './input-names.ts';
import { type CardInputsDraft, emptyInputsDraft } from './inputs.ts';
import { emptyVerbDraft, type VerbDraft } from './parts-of-speech/verb.ts';

const verb: VerbDraft = { ...emptyVerbDraft(), binyan: "pi'el" };

const verbDraft: CardInputsDraft = { ...emptyInputsDraft(), partOfSpeech: 'verb', verb };

describe('wordLabel', () => {
  test.each([
    ['nothing', undefined, verb, 'Hebrew word, with niqqud'],
    ['a noun', 'noun', verb, 'Hebrew word, with niqqud'],
    ['a verb', 'verb', verb, 'Infinitive, with niqqud'],
    ['a verb before its binyan', 'verb', { ...verb, binyan: undefined }, 'Infinitive, with niqqud'],
    [
      'a verb without an infinitive',
      'verb',
      { ...verb, binyan: "pu'al" },
      'Past for “he”, with niqqud',
    ],
    ['an adjective', 'adjective', verb, 'Masculine singular, with niqqud'],
  ] as const)('names the form of %s', (_, partOfSpeech, verbInputs, label) => {
    expect(wordLabel({ partOfSpeech, verb: verbInputs }, 'with')).toBe(label);
  });
});

describe('inputName', () => {
  test("names the word's inputs as their labels do", () => {
    expect(inputName('word', verbDraft)).toBe('infinitive without niqqud');
    expect(inputName('wordPointed', verbDraft)).toBe('infinitive with niqqud');
  });

  test('names any other input alike for every part of speech', () => {
    expect(inputName('binyan', verbDraft)).toBe('binyan');
  });
});
