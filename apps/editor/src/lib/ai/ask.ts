// Asks Claude from the page. Only the learner's click, add or save asks, and a request holds only
// the note's own text and part of speech, the dictionary's definitions of other entries spelled the
// same, and, for a verb's meanings, its own entry's definitions and prepositions.
import type {
  ExamplesRequest,
  MeaningSuggestions,
  MeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { meaningsFromHtml } from '@anki-hebrew/card/meanings/html.ts';
import {
  partsInReadingHint,
  readingHintParts,
} from '@anki-hebrew/card/reading-hint/reading-hint.ts';
import {
  type ClaudeAccess,
  type ClaudeMessages,
  ClaudeOffError,
  passThroughMessages,
} from '@anki-hebrew/claude/client.ts';
import { fetchFromAnki, isInsideAnki } from '#lib/api/bridge.ts';
import { fetchHomographs } from '#lib/api/dictionary.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { checkNote, type NoteCheck } from './check.ts';
import { writeExamples } from './examples.ts';
import { suggestMeanings } from './meanings.ts';
import { type CheckRequest, fieldTexts } from './note-text.ts';

// The add-on's pass-through, `claude/pass_through.py`, which holds the key.
function claudeThroughPassThrough(signal?: AbortSignal): ClaudeMessages {
  return passThroughMessages(`${location.origin}/api/claude`, {
    signal,
    fetch: isInsideAnki() ? fetchFromAnki : undefined,
  });
}

export function askForExamples(request: ExamplesRequest): Promise<Example[]> {
  return writeExamples(request, claudeThroughPassThrough());
}

export function askForMeanings(request: MeaningsRequest): Promise<MeaningSuggestions> {
  return suggestMeanings(request, claudeThroughPassThrough());
}

export async function askForNoteCheck(
  request: CheckRequest,
  signal?: AbortSignal,
): Promise<NoteCheck> {
  const { word = '', wordPointed = '', readingHint } = fieldTexts(request);
  const search = await fetchHomographs({
    word,
    wordPointed,
    partOfSpeech: request.partOfSpeech,
    meanings: meaningsFromHtml(request.fields.meanings ?? '').map(({ english }) => english),
  });
  // Claude would only argue with a hint that the app wrote, or with which readings the learner unchecked.
  const parts = readingHintParts(request.partOfSpeech, search);
  const isTheApps = partsInReadingHint(readingHint ?? '', parts) !== undefined;
  const toCheck = isTheApps
    ? { ...request, fields: { ...request.fields, readingHint: '' } }
    : request;
  return checkNote(toCheck, search.homographs, claudeThroughPassThrough(signal));
}

/** What to show once asking failed with `error`, and Claude's access, if the failure changed it. */
export function afterFailure(error: unknown): {
  failed: { kind: 'failed' } & Problem;
  access: ClaudeAccess | undefined;
} {
  return {
    failed: { kind: 'failed', ...describeError(error) },
    access: error instanceof ClaudeOffError ? error.access : undefined,
  };
}
