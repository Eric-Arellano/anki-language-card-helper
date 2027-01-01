// Fills the editor's inputs from the dictionary entry the learner picked, never the fields those
// inputs compose. An input the entry gives one value fills with it; one it gives several stays
// blank, with the values offered as choices; one it gives none stays blank.
//
// Editing a note, `prefillBlanks` fills only what the note leaves blank instead.
//
// Meanings gain a line for each of the entry's definitions, for the learner to choose from.

import type { DictionaryCandidate, DictionaryInfinitive } from '@anki-hebrew/dictionary/types.ts';
import { hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import type { CardInputsDraft } from '../inputs.ts';
import { withDefinitionsOffered } from '../meanings/edit-list.ts';
import { adjectiveFromEntry } from '../parts-of-speech/adjective.ts';
import { type Choices, choicesAmong, onlyValue } from '../parts-of-speech/entry-values.ts';
import { type NounChoices, nounFromEntry } from '../parts-of-speech/noun.ts';
import { infinitiveChoices, verbFromEntry } from '../parts-of-speech/verb.ts';

// Shaped like the inputs, so that a part of speech is never offered another's forms. Each list holds
// two or more values, except where `prefillBlanks` offers the one value a note already holds
// differently.
export type PrefillChoices = Choices<
  Pick<CardInputsDraft, 'word' | 'wordPointed' | 'partOfSpeech' | 'root'>
> & {
  // Each fills both `word` and `wordPointed`.
  infinitives?: DictionaryInfinitive[];
  noun: NounChoices;
  verb: Choices<CardInputsDraft['verb']>;
  adjective: Choices<CardInputsDraft['adjective']>;
};

export const NO_CHOICES: PrefillChoices = { noun: {}, verb: {}, adjective: {} };

export function prefillDraft(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillForms(draft, candidate);
  const meanings = withDefinitionsOffered(draft.meanings, candidate.definitions);
  return { draft: { ...filled, meanings }, choices };
}

function prefillForms(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { partOfSpeech } = candidate;
  // The page title is the dictionary's own unpointed spelling, so `ערים` typed becomes `עיר`.
  const word = { word: candidate.title, wordPointed: candidate.pointed ?? '' };
  const root = onlyValue(candidate.roots);
  const sharedChoices = { ...NO_CHOICES, root: choicesAmong(candidate.roots) };
  switch (partOfSpeech) {
    case 'noun': {
      const { noun, choices } = nounFromEntry(candidate.noun);
      return {
        draft: { ...draft, ...word, partOfSpeech, root, noun },
        choices: { ...sharedChoices, noun: choices },
      };
    }
    case 'verb': {
      const { choices, infinitives, ...inputs } = verbFromEntry(candidate, draft.word);
      return {
        draft: { ...draft, ...inputs, partOfSpeech, root },
        choices: { ...sharedChoices, infinitives, verb: choices },
      };
    }
    case 'adjective': {
      const { adjective, choices } = adjectiveFromEntry(candidate.adjective);
      return {
        draft: { ...draft, ...word, partOfSpeech, root, adjective },
        choices: { ...sharedChoices, adjective: choices },
      };
    }
    case 'adverb':
    case 'preposition':
    case 'phrase':
    case 'other':
      return { draft: { ...draft, ...word, partOfSpeech }, choices: NO_CHOICES };
  }
}

/**
 * `prefillDraft` for a note being edited: an input the note already holds keeps its value, and
 * the entry's value, where it differs, becomes a choice beside it.
 */
export function prefillBlanks(
  draft: CardInputsDraft,
  candidate: DictionaryCandidate,
): { draft: CardInputsDraft; choices: PrefillChoices } {
  const { draft: filled, choices } = prefillDraft(draft, candidate);
  const { word, wordPointed, partOfSpeech, root } = filled;
  const shared = fillBlanks(draft, { word, wordPointed, partOfSpeech, root }, choices);
  const { pluralOnly, ...nounInputs } = filled.noun;
  const noun = fillBlanks(draft.noun, nounInputs, choices.noun);
  const verb = fillBlanks(draft.verb, filled.verb, choices.verb);
  const adjective = fillBlanks(draft.adjective, filled.adjective, choices.adjective);
  return {
    draft: {
      ...filled,
      ...shared.inputs,
      noun: {
        ...noun.inputs,
        pluralOnly: draft.noun.gender === undefined ? pluralOnly : draft.noun.pluralOnly,
      },
      verb: verb.inputs,
      adjective: adjective.inputs,
    },
    choices: {
      ...shared.choices,
      // A verb's word and pointed word are its infinitive, which is offered as a pair, unless it has
      // none.
      ...(candidate.partOfSpeech === 'verb' &&
        hasInfinitive(candidate.verb.binyan) && {
          word: undefined,
          wordPointed: undefined,
          infinitives: infinitiveChoices(draft.wordPointed, candidate.verb.infinitives),
        }),
      noun: noun.choices,
      verb: verb.choices,
      adjective: adjective.choices,
    },
  };
}

// `filled`, except that an input that `held` fills keeps its value, and offers the one in `filled`
// where the two differ.
function fillBlanks<Inputs extends Record<string, string | undefined>>(
  held: NoInfer<Inputs>,
  filled: Inputs,
  choices: Choices<NoInfer<Inputs>>,
): { inputs: Inputs; choices: Choices<Inputs> } {
  const kept = Object.keys(filled).filter((key) => !isBlank(held[key]));
  const differing = kept.filter(
    (key) =>
      choices[key] === undefined &&
      !isBlank(filled[key]) &&
      !isSamePointedText(held[key] ?? '', filled[key] ?? ''),
  );
  return {
    inputs: { ...filled, ...Object.fromEntries(kept.map((key) => [key, held[key]])) },
    choices: { ...choices, ...Object.fromEntries(differing.map((key) => [key, [filled[key]]])) },
  };
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim() === '';
}
