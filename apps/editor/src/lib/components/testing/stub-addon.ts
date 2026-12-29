import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import type { NoteInfo, ReadAction } from '@anki-hebrew/anki/client.ts';
import { FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import type { FakeActionHandlers } from '@anki-hebrew/anki/testing/fake-anki.ts';
import type {
  MeaningSuggestions,
  MeaningsRequest,
  Suggestions,
  SuggestRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import { homographsOf } from '@anki-hebrew/card/checks/homographs.ts';
import { AiError } from '@anki-hebrew/claude/client.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { vi } from 'vitest';
import { askForMeanings, askForNoteCheck, askForSuggestions } from '#lib/ai/ask.ts';
import type { CheckRequest, NoteCheck } from '#lib/ai/check.ts';
import type { AnkiSetup, LoadedNote, StudyTime } from '#lib/api/anki.ts';
import type { KeyCheck, SaveKeyResult } from '#lib/api/claude.ts';
import { fetchHomographs, fetchReadings } from '#lib/api/dictionary.ts';
import type { AddonError } from '#lib/api/http.ts';

// Each test says what a lookup answers, rather than which rows the index holds, since a test may
// change a real entry to reach a case. `lookUp`'s own tests read the index.
vi.mock('@anki-hebrew/dictionary/lookup.ts', () => ({ lookUp: vi.fn() }));

// And what else reads the index: which readings a recording may say, and what else the word could be.
// They would count among `lookedUpWords`. Their own tests read the index.
vi.mock('#lib/api/dictionary.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/api/dictionary.ts')>()),
  fetchReadings: vi.fn(),
  fetchHomographs: vi.fn(),
}));

// Each test says what Claude's answer comes to, or throws. `ask.ts`'s own tests check
// what the add-on is sent.
vi.mock('#lib/ai/ask.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/ai/ask.ts')>()),
  askForSuggestions: vi.fn(),
  askForMeanings: vi.fn(),
  askForNoteCheck: vi.fn(),
}));

// An Anki that holds the deck and the note type, its fields as `note-type.ts` has them, and whose
// learner has added a word before.
export const ankiIsSetUp: AnkiSetup = {
  fieldOrder: FIELD_NAMES,
  makesDeck: false,
  hasAddedWord: true,
};

/** A new learner's study time, with fewer choices than the add-on gives. */
export const tenMinutesADay: StudyTime = {
  choices: [
    { minutes: 5, newCards: 3, reviews: 30 },
    { minutes: 10, newCards: 5, reviews: 50 },
  ],
  inUse: { kind: 'choice', minutes: 10 },
};

export const deckWasRenamed: AnkiSetup = {
  ...ankiIsSetUp,
  problem: { message: 'Anki has no deck named “Hebrew”.' },
};

export type AddonRequest = { method: string; path: string; body: unknown };

type SaveBody = {
  fields: Record<string, string>;
  mod: number;
  cardTypesToSuspend: OptionalCardType[];
};
type AddBody = {
  fields: Record<string, string>;
  allowDuplicate: boolean;
  cardTypesToSuspend: OptionalCardType[];
};

// The id and `mod` are made up: the stub's notes never meet a real one.
function addedNote({ fields }: AddBody): Response {
  return Response.json({ noteId: 1, mod: 1, fields });
}

function savedNote(held: LoadedNote, { fields }: SaveBody): Response {
  return Response.json({ ...held, mod: held.mod + 1, fields: { ...held.fields, ...fields } });
}

const notInDictionary: DictionaryLookup = {
  match: 'exact',
  candidates: [],
  titleHasEntry: false,
};

/** Wiktionary's answer when `candidates` are the word's entries, as `AddonReplies` takes it. */
export function foundInDictionary(...candidates: DictionaryCandidate[]): DictionaryLookup {
  return { match: 'exact', candidates, titleHasEntry: true };
}

/** How the stub answers each route; a route left out answers as an Anki that is set up, with no notes. */
export type AddonReplies = {
  // Whether Anki can take a word, which by default it can.
  setup?: () => AnkiSetup | Response;
  // The notes Anki's search for the word, the root or the English finds. Each defaults to none.
  foundByWord?: readonly NoteInfo[];
  foundByRoot?: readonly NoteInfo[];
  foundByMeaning?: readonly NoteInfo[];
  // The notes Anki holds, by id, joined by each one added; any other id answers 404.
  notes?: readonly LoadedNote[];
  // By default, a save writes its fields over the note and bumps its `mod`.
  saveNote?: (held: LoadedNote, body: SaveBody) => Response | Promise<Response>;
  // By default, Anki adds the note as sent.
  addNote?: (body: AddBody) => Response | Promise<Response>;
  // Or the error the index's route answered with.
  lookup?: DictionaryLookup | AddonError;
  storeMedia?: (body: { filename: string }) => Response | Promise<Response>;
  // Every Forvo download in Downloads, or why the folder can't be read. By default, there are none.
  forvoFilenames?: () => readonly string[] | { unreadable: string };
  // How Wiktionary reads a spelling, by default in no way it knows.
  readings?: (spelling: string) => string[];
  forvoFile?: (filename: string) => Response | Promise<Response>;
  // By default, Claude suggests nothing and finds no problems.
  suggest?: (request: SuggestRequest) => Suggestions | Promise<Suggestions>;
  improveMeanings?: (request: MeaningsRequest) => MeaningSuggestions | Promise<MeaningSuggestions>;
  check?: (request: CheckRequest, signal?: AbortSignal) => NoteCheck | Promise<NoteCheck>;
  studyTime?: () => StudyTime | null | Response;
  // By default, Anki takes the choice.
  chooseStudyTime?: (body: { minutes: number }) => Response | Promise<Response>;
  // By default, Anthropic accepts any key.
  checkKey?: () => KeyCheck | null | Response | Promise<KeyCheck | Response>;
  saveKey?: (body: { key: string }) => SaveKeyResult | Response | Promise<SaveKeyResult>;
};

/** The add-on, answering the editor's requests, and recording every one. */
export function stubAddon({
  setup = () => ankiIsSetUp,
  foundByWord = [],
  foundByRoot = [],
  foundByMeaning = [],
  notes = [],
  saveNote = savedNote,
  addNote = addedNote,
  lookup = notInDictionary,
  storeMedia = ({ filename }) => Response.json({ filename }),
  forvoFilenames = () => [],
  readings = () => [],
  forvoFile = () => new Response('mp3 bytes'),
  suggest = () => ({}),
  improveMeanings = () => ({ meanings: [] }),
  check = () => ({ findings: [] }),
  studyTime = () => tenMinutesADay,
  chooseStudyTime = () => Response.json(null),
  checkKey = () => 'accepted',
  saveKey = () => ({ kind: 'saved', replacedAnother: false }),
}: AddonReplies = {}) {
  const requests: AddonRequest[] = [];
  const held = [...notes];
  vi.mocked(lookUp)
    .mockReset()
    .mockImplementation(async () => {
      if (lookup instanceof Error) throw lookup;
      return lookup;
    });
  vi.mocked(fetchReadings)
    .mockReset()
    .mockImplementation(async (spelling) => readings(spelling));
  vi.mocked(fetchHomographs)
    .mockReset()
    .mockImplementation(async (note) => {
      if (lookup instanceof Error) {
        if (lookup.status === 503) return [];
        throw lookup;
      }
      return homographsOf(lookup, note);
    });
  vi.mocked(askForSuggestions)
    .mockReset()
    .mockImplementation(async (request) => suggest(request));
  vi.mocked(askForMeanings)
    .mockReset()
    .mockImplementation(async (request) => improveMeanings(request));
  vi.mocked(askForNoteCheck)
    .mockReset()
    .mockImplementation(async (request, signal) => check(request, signal));
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const body = init?.body === undefined ? undefined : JSON.parse(String(init.body));
    requests.push({ method: init?.method ?? 'GET', path: input, body });
    if (input === '/api/anki/read') {
      return answerAsReadRoute(
        ankiHolding({ held, foundByWord, foundByRoot, foundByMeaning }),
        body,
      );
    }
    if (input === '/api/anki/setup') {
      const answer = setup();
      return answer instanceof Response ? answer : Response.json(answer);
    }
    if (input === '/api/anki/notes') {
      const response = await addNote(body);
      if (response.ok) held.push(await response.clone().json());
      return response;
    }
    if (input.startsWith('/api/anki/notes/')) {
      const note = held.find(({ noteId }) => input === `/api/anki/notes/${noteId}`);
      if (note === undefined) {
        return Response.json({ details: 'Anki has no Hebrew note' }, { status: 404 });
      }
      return init?.method === 'POST' ? saveNote(note, body) : Response.json(note);
    }
    if (input === '/api/anki/media') return storeMedia(body);
    if (input === '/api/anki/study-time') {
      if (init?.method === 'POST') return chooseStudyTime(body);
      const answer = studyTime();
      return answer instanceof Response ? answer : Response.json(answer);
    }
    if (input === '/api/claude/key') {
      if (init?.method === 'DELETE') return Response.json(null);
      const answer = await (init?.method === 'POST' ? saveKey(body) : checkKey());
      return answer instanceof Response ? answer : Response.json(answer);
    }
    const url = new URL(input, 'http://127.0.0.1');
    if (url.pathname === '/api/forvo/downloads') {
      const listing = forvoFilenames();
      return Response.json(
        'unreadable' in listing
          ? { kind: 'unreadable', message: listing.unreadable }
          : { kind: 'listed', filenames: listing },
      );
    }
    if (url.pathname === '/api/forvo/downloads/file') {
      return forvoFile(url.searchParams.get('filename') ?? '');
    }
    return new Response(null, { status: 404 });
  });
  return requests;
}

// As Anki's `notesInfo` answers for a note the editor loaded.
function asNoteInfo({ noteId, mod, fields }: LoadedNote): NoteInfo {
  return {
    noteId,
    mod,
    modelName: NOTE_TYPE,
    fields: Object.fromEntries(
      Object.entries(fields).map(([name, value]) => [
        name,
        { value, order: FIELD_NAMES.indexOf(name) },
      ]),
    ),
  };
}

function noteIds(notes: readonly { noteId: number }[]): number[] {
  return notes.map(({ noteId }) => noteId);
}

// An Anki whose searches find what the test says, by the field each searches. A search by id finds
// only the notes Anki holds, so a note can be found by its word and gone by the time it opens.
function ankiHolding({
  held,
  foundByWord,
  foundByRoot,
  foundByMeaning,
}: {
  held: readonly LoadedNote[];
  foundByWord: readonly NoteInfo[];
  foundByRoot: readonly NoteInfo[];
  foundByMeaning: readonly NoteInfo[];
}): FakeActionHandlers {
  return {
    findNotes: ({ query }) => {
      const byId = query.match(/\bnid:(\d+)/);
      if (byId !== null) return noteIds(held).filter((noteId) => noteId === Number(byId[1]));
      if (query.includes('"Word:')) return noteIds(foundByWord);
      if (query.includes('"Root:')) return noteIds(foundByRoot);
      if (query.includes('"Meanings:')) return noteIds(foundByMeaning);
      throw new Error(`the stub's Anki can't search ${query}`);
    },
    notesInfo: ({ notes: requestedIds }) => {
      const all = [...held.map(asNoteInfo), ...foundByWord, ...foundByRoot, ...foundByMeaning];
      return requestedIds.flatMap((noteId) => all.find((note) => note.noteId === noteId) ?? []);
    },
    // Each file's bytes are its name, so a test can tell which file an element shows.
    retrieveMediaFile: ({ filename }) => Buffer.from(filename).toString('base64'),
  };
}

// As `/api/anki/read` does, in Anki's own envelope.
function answerAsReadRoute(
  handlers: FakeActionHandlers,
  { action, params }: { action: keyof FakeActionHandlers; params: unknown },
): Response {
  const handler = handlers[action] as ((params: unknown) => unknown) | undefined;
  if (handler === undefined) throw new Error(`the stub's Anki has no ${action}`);
  return Response.json({ result: handler(params), error: null });
}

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

/** Each spelling the editor asked the readings of, in order. */
export function spellingsRead(): string[] {
  return vi.mocked(fetchReadings).mock.calls.map(([spelling]) => spelling);
}

/** The params of each read of `action` the editor asked Anki for, in order. */
export function ankiReads(requests: AddonRequest[], action: ReadAction): unknown[] {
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

/** Claude declining, as `AddonReplies`' answers from Claude may. */
export function throwClaudeDeclined(): never {
  throw new AiError('Claude declined to answer.');
}

/**
 * A reply the test sends once it has done what the human does while waiting, as `reply` for one of
 * the questions to Claude or the writes to Anki, and the signal the editor asked Claude with.
 */
export function heldReply<T>() {
  let send: (body: T) => void = () => {};
  let signal: AbortSignal | undefined;
  const reply = new Promise<T>((resolve) => {
    send = resolve;
  });
  return {
    reply: (_: unknown, sentWith?: AbortSignal) => {
      signal = sentWith;
      return reply;
    },
    send: (body: T) => send(body),
    signal: () => signal,
  };
}
