import type {
  ActionParams,
  ActionResult,
  AnkiReadClient,
  NoteInfo,
  ReadAction,
} from '../client.ts';

export type FakeActionHandlers = {
  [A in ReadAction]?: (params: ActionParams[A]) => ActionResult<A>;
};

/** An AnkiConnect that answers only the actions a test gives it, and records every call. */
export function fakeAnki(handlers: FakeActionHandlers) {
  const calls: { action: ReadAction; params: unknown }[] = [];
  const anki: AnkiReadClient = async (action, ...[params]) => {
    calls.push({ action, params });
    const handler = handlers[action] as
      | ((params: unknown) => ActionResult<typeof action>)
      | undefined;
    // Not an AnkiError, which the code under test would catch and report as Anki failing.
    if (handler === undefined) throw new Error(`the fake has no ${action}`);
    return handler(params);
  };
  return { anki, calls };
}

/** An AnkiConnect holding only `notes`, which every search finds. */
export function ankiWithNotes(notes: NoteInfo[]) {
  return fakeAnki({
    findNotes: () => notes.map((note) => note.noteId),
    notesInfo: ({ notes: requestedIds }) =>
      notes.filter((note) => requestedIds.includes(note.noteId)),
  });
}
