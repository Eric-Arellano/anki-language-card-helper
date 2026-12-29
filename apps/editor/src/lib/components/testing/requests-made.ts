// What the editor asked for, read back from what `stub-addon.ts` recorded and mocked. A bare import,
// so that its mocks are in place before the modules below load, whichever file a test imports first.
import './stub-addon.ts';
import type { ReadAction } from '@anki-hebrew/anki/client.ts';
import type { MeaningsRequest, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { vi } from 'vitest';
import { askForMeanings, askForNoteCheck, askForSuggestions } from '#lib/ai/ask.ts';
import type { CheckRequest } from '#lib/ai/note-text.ts';
import { fetchHomographs, fetchReadings } from '#lib/api/dictionary.ts';
import type { AddonRequest } from './stub-addon.ts';

/** What the editor asked Claude for, in order. */
export function suggestRequests(): SuggestRequest[] {
  return vi.mocked(askForSuggestions).mock.calls.map(([request]) => request);
}

export function meaningsRequests(): MeaningsRequest[] {
  return vi.mocked(askForMeanings).mock.calls.map(([request]) => request);
}

export function checkRequests(): CheckRequest[] {
  return vi.mocked(askForNoteCheck).mock.calls.map(([request]) => request);
}

/** Each word the editor looked up, in order. */
export function lookedUpWords(): string[] {
  return vi.mocked(lookUp).mock.calls.map(([word]) => word);
}

/** Each word the editor asked the other readings of, in order. */
export function homographSearches(): string[] {
  return vi.mocked(fetchHomographs).mock.calls.map(([{ word }]) => word);
}

/** Each spelling the editor asked the readings of, in order. */
export function spellingsRead(): string[] {
  return vi.mocked(fetchReadings).mock.calls.map(([spelling]) => spelling);
}

/** The params of each read of `action` the editor asked Anki for, in order. */
function ankiReads(requests: AddonRequest[], action: ReadAction): unknown[] {
  return requests
    .filter((request) => request.path === '/api/anki/read')
    .map((request) => request.body as { action: string; params: unknown })
    .filter((body) => body.action === action)
    .map((body) => body.params);
}

/** The searches the editor asked Anki for, in order. */
export function ankiSearches(requests: AddonRequest[]): string[] {
  return ankiReads(requests, 'findNotes').map((params) => (params as { query: string }).query);
}

export function mediaRequests(requests: AddonRequest[]) {
  return requests.filter((request) => request.path === '/api/anki/media');
}

export function saveRequests(requests: AddonRequest[]) {
  return requests.filter(
    (request) => request.method === 'POST' && request.path.startsWith('/api/anki/notes/'),
  );
}

export function addRequests(requests: AddonRequest[]) {
  return requests.filter((request) => request.path === '/api/anki/notes');
}
