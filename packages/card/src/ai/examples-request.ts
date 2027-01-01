// What “Write with Claude” asks about, and what its reply may fill.

import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { CardDraft } from '../draft.ts';
import { isBlankExample } from '../examples.ts';
import { hebrewWord } from '../inputs.ts';
import { filledMeanings } from '../meanings/filled.ts';
import { labeledForms } from '../word-forms.ts';
import type { ExamplesRequest } from './requests.ts';

function requestBlocker({ word, partOfSpeech, meanings }: ExamplesRequest): string | undefined {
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
 * Whether Claude can write examples, or did. `answered` is what the word was once Claude's were added,
 * and until it changes, asking again would pay for more of the same.
 */
// *Rejected: hiding the button for the learner's own examples, because a word made before they had
// Claude could then get no help. Rejected: removing it once Claude answers, because a button that goes
// away when clicked was confusing.*
export function examplesSuggestion(
  request: ExamplesRequest,
  answered: ExamplesRequest | undefined,
): ExamplesSuggestion {
  const reason = requestBlocker(request);
  if (reason !== undefined) return { kind: 'blocked', reason };
  const isDone = JSON.stringify(request) === JSON.stringify(answered);
  return { kind: isDone ? 'done' : 'possible' };
}

/** Whether an answer to `asked` still fits. Examples typed since don't matter, since Claude's go after. */
export function isStillAsked(asked: ExamplesRequest, now: ExamplesRequest): boolean {
  return JSON.stringify({ ...asked, examples: [] }) === JSON.stringify({ ...now, examples: [] });
}

export function examplesRequest(
  { inputs, edits, examples }: Pick<CardDraft, 'inputs' | 'edits' | 'examples'>,
  partOfSpeech: PartOfSpeech,
): ExamplesRequest {
  return {
    word: hebrewWord(inputs).trim(),
    wordPointed: inputs.wordPointed.trim(),
    partOfSpeech,
    // Another part of speech keeps a preposition only for switching back to a verb.
    meanings: filledMeanings(inputs.meanings).map(({ english, preposition }) =>
      partOfSpeech === 'verb' && preposition !== undefined ? { english, preposition } : { english },
    ),
    forms: labeledForms(inputs, edits.forms ?? ''),
    examples: examples
      .filter((example) => !isBlankExample(example))
      .map(({ hebrew, english }) => ({ hebrew: hebrew.trim(), english: english.trim() })),
  };
}
