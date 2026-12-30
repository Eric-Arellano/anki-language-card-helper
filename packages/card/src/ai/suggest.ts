// What “Write with Claude” asks about, and what its reply may fill.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '../draft.ts';
import { type Example, isBlankExample } from '../examples.ts';
import { hebrewWord } from '../inputs.ts';
import { filledMeanings } from '../meanings/filled.ts';
import { labeledForms } from '../word-forms.ts';
import type { SuggestRequest } from './requests.ts';

function requestBlocker({ word, partOfSpeech, meanings }: SuggestRequest): string | undefined {
  if (word === '' || meanings.length === 0) return 'Type the word and a meaning first.';
  // The examples show each meaning with its preposition, so Claude needs every one.
  if (partOfSpeech === 'verb' && meanings.some(({ preposition }) => preposition === undefined)) {
    return 'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.';
  }
  return undefined;
}

/** What Claude's button on the examples has to say. */
export type ExamplesSuggestion =
  | { kind: 'possible' }
  | { kind: 'done' }
  // `reason` tells the learner what to do first.
  | { kind: 'blocked'; reason: string };

/**
 * Whether Claude can write a word's examples, or did. `undefined` for the learner's own, which have no
 * button, since Claude neither adds to them nor replaces them.
 */
// *Rejected: graying the button out for the learner's own, because most words have examples when they
// are opened again, and each would carry a dead button and its reason. Rejected: removing it once
// Claude answers, because a button that goes away when clicked was confusing.*
export function examplesSuggestion(
  request: SuggestRequest,
  examples: readonly Example[],
  written: readonly Example[] | undefined,
): ExamplesSuggestion | undefined {
  if (!examples.every(isBlankExample)) {
    return holdsAnyOf(written ?? [], examples) ? { kind: 'done' } : undefined;
  }
  const reason = requestBlocker(request);
  return reason === undefined ? { kind: 'possible' } : { kind: 'blocked', reason };
}

// By either side, so an example is still Claude's after the learner fixes its Hebrew.
function holdsAnyOf(written: readonly Example[], examples: readonly Example[]): boolean {
  return examples.some(
    (example) =>
      !isBlankExample(example) &&
      written.some(
        ({ hebrew, english }) => hebrew === example.hebrew || english === example.english,
      ),
  );
}

export function suggestRequest(
  { inputs, edits }: Pick<CardDraft, 'inputs' | 'edits'>,
  partOfSpeech: PartOfSpeech,
): SuggestRequest {
  return {
    word: hebrewWord(inputs).trim(),
    pointed: inputs.wordPointed.trim(),
    partOfSpeech,
    // Another part of speech keeps a preposition only for switching back to a verb.
    meanings: filledMeanings(inputs.meanings).map(({ english, preposition }) =>
      partOfSpeech === 'verb' && preposition !== undefined ? { english, preposition } : { english },
    ),
    forms: labeledForms(inputs, edits.forms ?? ''),
  };
}

// Until the human edits what Claude wrote, so it's clear what hasn't been read yet.
export function isUnreadSuggestion(
  suggestion: readonly Example[] | undefined,
  current: readonly Example[],
): boolean {
  return suggestion !== undefined && JSON.stringify(suggestion) === JSON.stringify(current);
}
