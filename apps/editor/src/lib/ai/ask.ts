// Asks Claude from the page. Only the human's click, add or save asks, and a request holds only the
// note's own text and part of speech, the dictionary's definitions of other entries spelled the
// same, and, for a verb's meanings, its own entry's definitions and prepositions.
import type {
  MeaningSuggestions,
  MeaningsRequest,
  Suggestions,
  SuggestRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import {
  type ClaudeAccess,
  type ClaudeMessages,
  ClaudeOffError,
  passThroughMessages,
} from '@anki-hebrew/claude/client.ts';
import { fetchFromAnki, isInsideAnki } from '#lib/api/bridge.ts';
import { dictionaryIndex } from '#lib/api/dictionary.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import { type CheckRequest, checkNote, fieldTexts, type NoteCheck } from './check.ts';
import { lookUpHomographs } from './homographs.ts';
import { suggestMeanings } from './meanings.ts';
import { suggest } from './suggest.ts';

// The add-on's pass-through, `claude_pass_through.py`, which holds the key.
function claudeThroughPassThrough(signal?: AbortSignal): ClaudeMessages {
  return passThroughMessages(`${location.origin}/api/claude`, {
    signal,
    fetch: isInsideAnki() ? fetchFromAnki : undefined,
  });
}

export async function askForSuggestions(request: SuggestRequest): Promise<Suggestions> {
  // Looked up here, because the editor stops looking up once an entry is picked.
  const homographs = await lookUpHomographs(
    dictionaryIndex,
    request.word,
    request.pointed,
    request.partOfSpeech,
  );
  return suggest(request, homographs, claudeThroughPassThrough());
}

export function askForMeanings(request: MeaningsRequest): Promise<MeaningSuggestions> {
  return suggestMeanings(request, claudeThroughPassThrough());
}

export async function askForNoteCheck(
  request: CheckRequest,
  signal?: AbortSignal,
): Promise<NoteCheck> {
  const { word = '', wordPointed = '' } = fieldTexts(request);
  const homographs = await lookUpHomographs(
    dictionaryIndex,
    word,
    wordPointed,
    request.partOfSpeech,
  );
  return checkNote(request, homographs, claudeThroughPassThrough(signal));
}

/** What to show once asking failed with `error`, and Claude's access, if the failure changed it. */
export function afterFailure(error: unknown): {
  failed: { kind: 'failed'; message: string; details: string | undefined };
  access: ClaudeAccess | undefined;
} {
  return {
    failed: { kind: 'failed', message: errorMessage(error), details: errorDetails(error) },
    access: error instanceof ClaudeOffError ? error.access : undefined,
  };
}
