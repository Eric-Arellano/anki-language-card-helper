// What in the grammar needs the learner, rather than only a look.

import { hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import { spellsWord } from '@anki-hebrew/hebrew/spelling/keys.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { EntryPick } from '../entry/entry-pick.ts';
import type { PrefillChoices } from '../entry/prefill.ts';
import { type CardInputsDraft, hebrewWord, missingInputs } from '../inputs.ts';
import { type GrammarForm, shownForms, shownRoot } from './forms.ts';

export type GrammarNeed = 'missing' | 'differs' | 'misspelled';

/** Why the grammar needs the learner to see its fields. Empty when its summary is enough. */
export function grammarNeeds(inputs: CardInputsDraft, choices: PrefillChoices): GrammarNeed[] {
  return [
    ...(isMissingGrammar(inputs, choices) ? (['missing'] as const) : []),
    ...(differsFromWiktionary(inputs, choices) ? (['differs'] as const) : []),
    ...(misspellsWord(inputs) || misspellsPast(inputs) ? (['misspelled'] as const) : []),
  ];
}

// The learner chooses among several infinitives under the word, which fills in its niqqud too.
function isMissingGrammar(inputs: CardInputsDraft, choices: PrefillChoices): boolean {
  return missingInputs(inputs).some((input) => {
    if (input === 'word' || input === 'meanings') return false;
    return input !== 'wordPointed' || choices.infinitives === undefined;
  });
}

// Infinitives are left out, since they are offered under the word.
function differsFromWiktionary(inputs: CardInputsDraft, choices: PrefillChoices): boolean {
  const { partOfSpeech, noun, verb } = inputs;
  const shown: { value: string | undefined; offered: readonly string[] | undefined }[] = [
    { value: inputs.wordPointed, offered: choices.wordPointed },
    ...(partOfSpeech === 'noun' ? [{ value: noun.gender, offered: choices.noun.gender }] : []),
    ...(partOfSpeech === 'verb' ? [{ value: verb.binyan, offered: choices.verb.binyan }] : []),
    ...(partOfSpeech === 'verb' && hasInfinitive(verb.binyan)
      ? [{ value: verb.pastUnpointed, offered: choices.verb.pastUnpointed }]
      : []),
    ...shownForms(inputs, choices),
    ...shownRoot(inputs, choices),
  ];
  return shown.some(
    ({ value = '', offered = [] }) =>
      value.trim() !== '' && offered.length > 0 && !isAmong(value, offered),
  );
}

function isAmong(value: string, offered: readonly string[]): boolean {
  return offered.some((each) => isSamePointedText(value, each));
}

/**
 * The forms that Wiktionary lists several of, for the learner to choose from. One that the learner
 * typed something else into isn't asked about again.
 */
export function formsToChoose(inputs: CardInputsDraft, choices: PrefillChoices): GrammarForm[] {
  return [...shownForms(inputs, choices), ...shownRoot(inputs, choices)].filter(
    ({ value, offered }) => offered.length > 1 && (value.trim() === '' || isAmong(value, offered)),
  );
}

/** The forms still blank that Wiktionary lists several of, until the learner chooses one or none. */
export function unansweredForms(
  inputs: CardInputsDraft,
  { choices, declinedForms }: Pick<EntryPick, 'choices' | 'declinedForms'>,
): GrammarForm[] {
  return formsToChoose(inputs, choices).filter(
    ({ key, value }) => value.trim() === '' && !declinedForms.includes(key),
  );
}

// Only warnings, since a correct spelling can fail the comparison.

/** Whether the word's letters with niqqud differ from those without. */
export function misspellsWord(inputs: CardInputsDraft): boolean {
  return differInLetters(inputs.wordPointed, hebrewWord(inputs));
}

/** As `misspellsWord`, for a verb's past, while the editor shows one. */
export function misspellsPast({
  partOfSpeech,
  verb,
}: Pick<CardInputsDraft, 'partOfSpeech' | 'verb'>): boolean {
  return (
    partOfSpeech === 'verb' &&
    hasInfinitive(verb.binyan) &&
    differInLetters(verb.pastPointed, verb.pastUnpointed)
  );
}

function differInLetters(pointed: string, unpointed: string): boolean {
  return pointed.trim() !== '' && unpointed.trim() !== '' && !spellsWord(pointed, unpointed);
}
