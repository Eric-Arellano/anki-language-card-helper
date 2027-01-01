import {
  cardsMadeBy,
  type OptionalCardType,
  type SettingsCardType,
} from '@anki-hebrew/anki/card-types.ts';
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import type {
  ExamplesRequest,
  MeaningSuggestions,
  MeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { homographsOf, NOTHING_FOUND } from '@anki-hebrew/card/reading-hint/homographs.ts';
import { AiError } from '@anki-hebrew/claude/client.ts';
import { lookUpEnglish } from '@anki-hebrew/dictionary/english.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryEntry, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { vi } from 'vitest';
import { askForExamples, askForMeanings, askForNoteCheck } from '#lib/ai/ask.ts';
import type { NoteCheck } from '#lib/ai/check.ts';
import type { CheckRequest } from '#lib/ai/note-text.ts';
import type { CardsInDeck } from '#lib/api/anki/cards.ts';
import type { CheckUp, Fix } from '#lib/api/anki/check-up.ts';
import type { HeldCards, LoadedNote, OtherNote } from '#lib/api/anki/notes.ts';
import type { AnkiSetup } from '#lib/api/anki/setup.ts';
import type { StudyTime } from '#lib/api/anki/study-time.ts';
import type { KeyCheck, SaveKeyResult } from '#lib/api/claude.ts';
import { fetchHomographs, fetchReadings } from '#lib/api/dictionary.ts';
import type { AddonError } from '#lib/api/http.ts';
import { answerRead, type Found } from './stub-anki.ts';

// Each test says what a lookup answers, rather than which rows the index holds, since a test may
// change a real entry to reach a case. `lookUp`'s own tests read the index.
vi.mock('@anki-hebrew/dictionary/lookup.ts', () => ({ lookUp: vi.fn() }));
vi.mock('@anki-hebrew/dictionary/english.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@anki-hebrew/dictionary/english.ts')>()),
  lookUpEnglish: vi.fn(),
}));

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
  askForExamples: vi.fn(),
  askForMeanings: vi.fn(),
  askForNoteCheck: vi.fn(),
}));

// An Anki that holds the deck and the note type, and whose learner has added a word before.
export const ankiIsSetUp: AnkiSetup = {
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

/** A deck with no cards to turn off or on. */
export const noCardsInDeck: CardsInDeck = {
  Writing: { on: 0, off: 0 },
  Listening: { on: 0, off: 0 },
};

/** What the add-on answers when nothing about the rest of Anki needs fixing. */
export const nothingToFix: CheckUp = { fsrsIsOff: false, decksOnDefault: [], wordsApart: [] };

export const deckWasRenamed: AnkiSetup = {
  ...ankiIsSetUp,
  problem: { message: 'Anki has no deck named “Hebrew”.' },
};

export type AddonRequest = { method: string; path: string; body: unknown };

type SaveBody = {
  fields: Record<string, string>;
  mod: number;
  cardTypesToSuspend: OptionalCardType[];
  cardTypesToUnsuspend: OptionalCardType[];
  otherNotes: OtherNote[];
};
type AddBody = {
  fields: Record<string, string>;
  allowDuplicate: boolean;
  cardTypesToSuspend: OptionalCardType[];
  otherNotes: OtherNote[];
};

// The id and `mod` are made up: the stub's notes never meet a real one.
function addedNote({ fields }: AddBody): Response {
  return Response.json({ noteId: 1, mod: 1, fields });
}

function savedNote(held: LoadedNote, { fields }: SaveBody): Response {
  return Response.json({ ...held, mod: held.mod + 1, fields: { ...held.fields, ...fields } });
}

function forvoListing(filenames: readonly string[] | { unreadable: string }) {
  return 'unreadable' in filenames
    ? { kind: 'unreadable', message: filenames.unreadable }
    : { kind: 'listed', filenames };
}

const notInDictionary: DictionaryLookup = {
  match: 'exact',
  entries: [],
  titleHasEntry: false,
};

/** Wiktionary's answer when it has `entries` for the word, as `AddonReplies` takes it. */
export function foundInDictionary(...entries: DictionaryEntry[]): DictionaryLookup {
  return { match: 'exact', entries, titleHasEntry: true };
}

/** How the stub answers each route; a route left out answers as an Anki that is set up, with no notes. */
export type AddonReplies = {
  // Whether Anki can take a word, which by default it can.
  setup?: () => AnkiSetup | Response | Promise<AnkiSetup>;
  // The notes Anki's search for the word, the root or the English finds, or the error it fails with.
  // Each defaults to none.
  foundByWord?: Found;
  foundByRoot?: Found;
  foundByMeaning?: Found;
  // The notes Anki holds, by id, joined by each one added; any other id answers 404.
  notes?: readonly LoadedNote[];
  // Which cards a word has, and whether each is on. By default, those its fields make, all on.
  heldCards?: (note: LoadedNote) => HeldCards | Response;
  // By default, a save writes its fields over the note and bumps its `mod`.
  saveNote?: (held: LoadedNote, body: SaveBody) => Response | Promise<Response>;
  // By default, Anki adds the note as sent.
  addNote?: (body: AddBody) => Response | Promise<Response>;
  // Or the error the index's route answered with.
  lookup?: DictionaryLookup | AddonError;
  // The same for English. By default, no entry has it.
  englishLookup?: readonly DictionaryEntry[] | AddonError;
  storeMedia?: (body: { filename: string }) => Response | Promise<Response>;
  // Every Forvo download in Downloads, or why the folder can't be read. By default, there are none.
  forvoFilenames?: () => readonly string[] | { unreadable: string };
  // How Wiktionary reads a spelling, by default in no way it knows.
  readings?: (spelling: string) => string[];
  forvoFile?: (filename: string) => Response | Promise<Response>;
  // By default, Claude writes no examples, suggests no meanings and finds no problems.
  writeExamples?: (request: ExamplesRequest) => Example[] | Promise<Example[]>;
  improveMeanings?: (request: MeaningsRequest) => MeaningSuggestions | Promise<MeaningSuggestions>;
  check?: (request: CheckRequest, signal?: AbortSignal) => NoteCheck | Promise<NoteCheck>;
  // By default, Anki takes the choice.
  turnCardTypeForNewWords?: () => Response | Promise<Response>;
  // By default, there are none.
  cardsInDeck?: () => CardsInDeck | Response;
  turnCardsInDeck?: (body: {
    cardType: SettingsCardType;
    on: boolean;
  }) => CardsInDeck | Response | Promise<CardsInDeck>;
  studyTime?: () => StudyTime | null | Response;
  // By default, Anki takes the choice.
  chooseStudyTime?: (body: { minutes: number }) => Response | Promise<Response>;
  // By default, there is nothing to fix.
  checkUp?: () => CheckUp | null | Response;
  fix?: (body: { fix: Fix }) => CheckUp | null | Response | Promise<CheckUp | Response>;
  // By default, Anthropic accepts any key.
  checkKey?: () => KeyCheck | null | Response | Promise<KeyCheck | Response>;
  saveKey?: (body: { key: string }) => SaveKeyResult | Response | Promise<SaveKeyResult>;
  removeKey?: () => Response;
};

/** The add-on, answering the editor's requests, and recording every one. */
export function stubAddon({
  setup = () => ankiIsSetUp,
  foundByWord = [],
  foundByRoot = [],
  foundByMeaning = [],
  notes = [],
  heldCards = ({ fields }) =>
    Object.fromEntries(cardsMadeBy(fromAnkiFields(fields)).map((card) => [card, true])),
  saveNote = savedNote,
  addNote = addedNote,
  lookup = notInDictionary,
  englishLookup = [],
  storeMedia = ({ filename }) => Response.json({ filename }),
  forvoFilenames = () => [],
  readings = () => [],
  forvoFile = () => new Response('mp3 bytes'),
  writeExamples = () => [],
  improveMeanings = () => ({ meanings: [] }),
  check = () => ({ findings: [] }),
  turnCardTypeForNewWords = () => Response.json(null),
  cardsInDeck = () => noCardsInDeck,
  turnCardsInDeck = () => noCardsInDeck,
  studyTime = () => tenMinutesADay,
  chooseStudyTime = () => Response.json(null),
  checkUp = () => nothingToFix,
  fix = () => nothingToFix,
  checkKey = () => 'accepted',
  saveKey = () => ({ kind: 'saved', replacedAnother: false }),
  removeKey = () => Response.json(null),
}: AddonReplies = {}) {
  const requests: AddonRequest[] = [];
  const held = [...notes];
  async function addAndHold(body: AddBody): Promise<Response> {
    const response = await addNote(body);
    if (response.ok) held.push(await response.clone().json());
    return response;
  }
  function saveHeld(path: string, body: SaveBody): Response | Promise<Response> {
    const note = held.find(({ noteId }) => path === `/api/anki/notes/${noteId}`);
    return note === undefined
      ? Response.json({ details: 'Anki has no Hebrew note' }, { status: 404 })
      : saveNote(note, body);
  }
  function readCards(path: string): HeldCards | Response {
    const note = held.find(({ noteId }) => path === `/api/anki/notes/${noteId}/cards`);
    return note === undefined ? new Response(null, { status: 404 }) : heldCards(note);
  }
  vi.mocked(lookUp)
    .mockReset()
    .mockImplementation(async () => {
      if (lookup instanceof Error) throw lookup;
      return lookup;
    });
  vi.mocked(lookUpEnglish)
    .mockReset()
    .mockImplementation(async () => {
      if (englishLookup instanceof Error) throw englishLookup;
      return [...englishLookup];
    });
  vi.mocked(fetchReadings)
    .mockReset()
    .mockImplementation(async (spelling) => readings(spelling));
  vi.mocked(fetchHomographs)
    .mockReset()
    .mockImplementation(async (note) => {
      if (lookup instanceof Error) {
        if (lookup.status === 503) return NOTHING_FOUND;
        throw lookup;
      }
      return homographsOf(lookup, note);
    });
  vi.mocked(askForExamples)
    .mockReset()
    .mockImplementation(async (request) => writeExamples(request));
  vi.mocked(askForMeanings)
    .mockReset()
    .mockImplementation(async (request) => improveMeanings(request));
  vi.mocked(askForNoteCheck)
    .mockReset()
    .mockImplementation(async (request, signal) => check(request, signal));
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const body = init?.body === undefined ? undefined : JSON.parse(String(init.body));
    const method = init?.method ?? 'GET';
    requests.push({ method, path: input, body });
    const { pathname, searchParams } = new URL(input, 'http://127.0.0.1');
    // In the order of `route` in the add-on's `api.py`.
    const answers: Record<string, () => unknown> = {
      'GET /api/anki/setup': setup,
      'POST /api/anki/read': () =>
        answerRead({ held, foundByWord, foundByRoot, foundByMeaning }, body),
      'POST /api/anki/notes': () => addAndHold(body),
      'POST /api/anki/media': () => storeMedia(body),
      'POST /api/anki/card-types-off': turnCardTypeForNewWords,
      'GET /api/anki/cards-in-deck': cardsInDeck,
      'POST /api/anki/cards-in-deck': () => turnCardsInDeck(body),
      'GET /api/anki/study-time': studyTime,
      'POST /api/anki/study-time': () => chooseStudyTime(body),
      'GET /api/anki/check-up': checkUp,
      'POST /api/anki/check-up': () => fix(body),
      'GET /api/claude/key': checkKey,
      'POST /api/claude/key': () => saveKey(body),
      'DELETE /api/claude/key': removeKey,
      'GET /api/forvo/downloads': () => forvoListing(forvoFilenames()),
      'GET /api/forvo/downloads/file': () => forvoFile(searchParams.get('filename') ?? ''),
      'POST /api/anki/notes/:id': () => saveHeld(pathname, body),
      'GET /api/anki/notes/:id/cards': () => readCards(pathname),
    };
    const path = pathname.replace(/^(\/api\/anki\/notes)\/[^/]+/, '$1/:id');
    const answer = answers[`${method} ${path}`];
    if (answer === undefined) return new Response(null, { status: 404 });
    const answered = await answer();
    return answered instanceof Response ? answered : Response.json(answered);
  });
  return requests;
}

/** Claude declining, as `AddonReplies`' answers from Claude may. */
export function throwClaudeDeclined(): never {
  throw new AiError('Claude declined to answer.');
}

/**
 * A reply the test sends once it has done what the learner does while waiting, as `reply` for one
 * of the questions to Claude or the writes to Anki, and the signal the editor asked Claude with.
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
