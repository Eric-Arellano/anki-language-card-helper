// What Suggest with Claude asks about, and what its reply may fill.

import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '../draft.ts';
import { type Example, isBlankExample } from '../examples.ts';
import { hebrewWord } from '../inputs.ts';
import { filledMeanings } from '../meanings/filled.ts';
import { labeledForms } from '../word-forms.ts';
import type { Suggestions, SuggestRequest } from './requests.ts';

/** Why `request` can't be asked, or `undefined` once the request can be asked. */
export function suggestRequestBlocker({
  word,
  partOfSpeech,
  meanings,
}: SuggestRequest): string | undefined {
  if (word === '' || meanings.length === 0) return 'Type the word and a meaning first.';
  // The examples show each meaning with its preposition, so Claude needs every one.
  if (partOfSpeech === 'verb' && meanings.some(({ preposition }) => preposition === undefined)) {
    return 'Click “Improve with Claude” to fill in each preposition first, or choose them yourself.';
  }
  return undefined;
}

/** Why there is nothing to ask Claude for yet, or `undefined` once there is. */
export function suggestBlocker(
  request: SuggestRequest,
  examples: readonly Example[],
): string | undefined {
  const requestBlocker = suggestRequestBlocker(request);
  if (requestBlocker !== undefined) return requestBlocker;
  if (!examples.every(isBlankExample)) {
    return 'This word already has examples. Clear them to have Claude suggest new ones.';
  }
  return undefined;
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

// Only while every row is still blank as the reply lands, so typing during the call wins.
export function filledBlanks(
  { examples: suggested }: Suggestions,
  examples: readonly Example[],
): Suggestions {
  return suggested !== undefined && examples.every(isBlankExample) ? { examples: suggested } : {};
}

// Until the human edits what Claude wrote, so it's clear what hasn't been read yet.
export function isUnreadSuggestion(
  suggestion: readonly Example[] | undefined,
  current: readonly Example[],
): boolean {
  return suggestion !== undefined && JSON.stringify(suggestion) === JSON.stringify(current);
}
