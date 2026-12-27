// What Suggest with Claude asks about, and what its reply may fill.

import type { FieldKey, FieldValues, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '../draft.ts';
import { type Example, isBlankExample } from '../examples.ts';
import { filledMeanings } from '../meanings/filled.ts';
import { labeledForms } from '../parts-of-speech/forms.ts';
import { SUGGESTED_HINTS, type Suggestions, type SuggestRequest } from './requests.ts';

function isBlankHint(edits: FieldValues, field: FieldKey): boolean {
  return (edits[field] ?? '').trim() === '';
}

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
  { edits, examples }: Pick<CardDraft, 'edits' | 'examples'>,
): string | undefined {
  const requestBlocker = suggestRequestBlocker(request);
  if (requestBlocker !== undefined) return requestBlocker;
  if (
    !examples.every(isBlankExample) &&
    SUGGESTED_HINTS.every((field) => !isBlankHint(edits, field))
  ) {
    return 'The examples and both hints are filled. Clear one to have it suggested again.';
  }
  return undefined;
}

export function suggestRequest(
  { inputs, edits }: Pick<CardDraft, 'inputs' | 'edits'>,
  partOfSpeech: PartOfSpeech,
): SuggestRequest {
  return {
    word: inputs.word.trim(),
    pointed: inputs.wordPointed.trim(),
    partOfSpeech,
    // Another part of speech keeps a preposition only for switching back to a verb.
    meanings: filledMeanings(inputs.meanings).map(({ english, preposition }) =>
      partOfSpeech === 'verb' && preposition !== undefined ? { english, preposition } : { english },
    ),
    forms: labeledForms(inputs, edits.forms ?? ''),
  };
}

// Only what is still blank as the reply lands, so typing during the call wins. The examples are
// filled as a whole, and only while every row is blank.
export function filledBlanks(
  suggestions: Suggestions,
  edits: FieldValues,
  examples: readonly Example[],
): Suggestions {
  const hints = SUGGESTED_HINTS.flatMap((field) => {
    const value = suggestions[field];
    return value !== undefined && isBlankHint(edits, field) ? [[field, value] as const] : [];
  });
  const fillsExamples = suggestions.examples !== undefined && examples.every(isBlankExample);
  return {
    ...Object.fromEntries(hints),
    ...(fillsExamples ? { examples: suggestions.examples } : {}),
  };
}

// Until the human edits what Claude wrote, so it's clear what hasn't been read yet.
export function isUnreadSuggestion(
  field: FieldKey,
  suggested: Suggestions,
  edits: FieldValues,
  examples: readonly Example[],
): boolean {
  switch (field) {
    case 'examples':
      return (
        suggested.examples !== undefined &&
        JSON.stringify(suggested.examples) === JSON.stringify(examples)
      );
    case 'writingHint':
    case 'readingHint':
      return suggested[field] !== undefined && suggested[field] === edits[field];
    default:
      return false;
  }
}
