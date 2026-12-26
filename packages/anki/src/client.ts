import { z } from 'zod';

const noteInfoSchema = z.object({
  noteId: z.number(),
  modelName: z.string(),
  // Seconds since the epoch of the note's last edit or sync, which reviewing a card leaves alone.
  mod: z.number(),
  fields: z.record(z.string(), z.object({ value: z.string(), order: z.number() })),
});

export type NoteInfo = z.infer<typeof noteInfoSchema>;

// The allowlist, all of it reads: the add-on answers them for the page, and AnkiConnect answers them
// for a script in my terminal. An action missing from this object can't be typed or sent. Writes
// stay out, since each is a request of its own to the add-on, whose checks a page can't skip. The
// list is also spelled out in AGENTS.md, enforced on Bash by `.claude/hooks/anki-guard.sh`, and
// answered by the add-on's `ankiconnect.py`, which a test checks against this one: change all four
// together.
// *Rejected: AGENTS.md pointing here instead, because the hook has to stay independent of app
// code, and a rule you have to open another file to read gets skipped.*
const resultSchemaByReadAction = {
  version: z.number(),
  deckNames: z.array(z.string()),
  modelNames: z.array(z.string()),
  modelFieldNames: z.array(z.string()),
  modelFieldDescriptions: z.array(z.string()),
  // Keyed by card template name.
  modelTemplates: z.record(z.string(), z.object({ Front: z.string(), Back: z.string() })),
  // The note type's Styling, which defines the classes the editor's HTML uses, like `prep`.
  modelStyling: z.object({ css: z.string() }),
  findNotes: z.array(z.number()),
  notesInfo: z.array(noteInfoSchema),
  // The file's bytes in base64, or `false` when the media folder has no such file.
  retrieveMediaFile: z.union([z.base64(), z.literal(false)]),
};

export type ReadAction = keyof typeof resultSchemaByReadAction;

function isReadAction(action: string): action is ReadAction {
  return Object.hasOwn(resultSchemaByReadAction, action);
}

export type ActionParams = {
  version: undefined;
  deckNames: undefined;
  modelNames: undefined;
  modelFieldNames: { modelName: string };
  modelFieldDescriptions: { modelName: string };
  modelTemplates: { modelName: string };
  modelStyling: { modelName: string };
  findNotes: { query: string };
  notesInfo: { notes: number[] };
  retrieveMediaFile: { filename: string };
};

export type ActionResult<A extends ReadAction> = z.infer<(typeof resultSchemaByReadAction)[A]>;

export type AnkiReadClient = <A extends ReadAction>(
  action: A,
  ...params: ActionParams[A] extends undefined ? [] : [ActionParams[A]]
) => Promise<ActionResult<A>>;

/** Sends one request and answers with AnkiConnect's JSON envelope, or throws an `AnkiError`. */
export type AnkiTransport = (action: ReadAction, params: unknown) => Promise<unknown>;

/** Anki is closed, refused the request, or answered with something we don't understand. */
export class AnkiError extends Error {
  override name = 'AnkiError';
}

/** Anki refused the request, with `reason` the error text it sent. */
export class AnkiRefusal extends AnkiError {
  override name = 'AnkiRefusal';
  readonly reason: string;

  constructor(action: ReadAction, reason: string) {
    super(`AnkiConnect refused ${action}: ${reason}`);
    this.reason = reason;
  }
}

const responseEnvelopeSchema = z.object({ result: z.unknown(), error: z.string().nullable() });

function ankiConnectAt(ankiConnectUrl: string): AnkiTransport {
  return async (action, params) => {
    let response: Response;
    try {
      response = await fetch(ankiConnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, version: 6, params }),
        // A redirect could carry the card's contents off this machine.
        redirect: 'error',
      });
    } catch (cause) {
      throw new AnkiError(
        "Anki isn't answering. Open Anki, and make sure it has the AnkiConnect add-on.",
        { cause },
      );
    }
    if (!response.ok) {
      throw new AnkiError(`AnkiConnect answered ${response.status} to ${action}`);
    }
    return response.json().catch(() => undefined);
  };
}

export function createAnkiClient(ankiConnectUrl: string): AnkiReadClient {
  return createAnkiReadClient(ankiConnectAt(ankiConnectUrl));
}

/** Checks the reply as AnkiConnect's, whatever `transport` carried it. */
export function createAnkiReadClient(transport: AnkiTransport): AnkiReadClient {
  return async (action, ...[params]) => {
    // The types already refuse other actions; this refuses them from untyped callers too.
    if (!isReadAction(action)) {
      throw new AnkiError(`AnkiConnect action not allowed: ${action}`);
    }

    const envelope = responseEnvelopeSchema.safeParse(await transport(action, params));
    if (!envelope.success) {
      throw new AnkiError(`AnkiConnect sent an unexpected reply to ${action}`);
    }
    if (envelope.data.error !== null) {
      throw new AnkiRefusal(action, envelope.data.error);
    }

    const result = resultSchemaByReadAction[action].safeParse(envelope.data.result);
    if (!result.success) {
      throw new AnkiError(`AnkiConnect sent an unexpected result for ${action}`);
    }
    return result.data as ActionResult<typeof action>;
  };
}
