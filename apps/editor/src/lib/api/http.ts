import { AiError } from '@anki-hebrew/claude/client.ts';
import { z } from 'zod';
import { askAnki, type BridgeRequest, isInsideAnki } from './bridge.ts';

// The add-on refuses with a message the learner can act on, or, for the app's own bug, with details for
// whoever can fix it. `ApiError` and `AppBug` in its `api_response.py` are the two.
const errorBodySchema = z.union([
  z.object({ message: z.string() }),
  z.object({ details: z.string() }),
]);

export type ErrorBody = z.infer<typeof errorBodySchema>;

/** The add-on refused the request, with the body and status it answered. */
export class RouteError extends Error {
  override name = 'RouteError';
  readonly status: number;
  readonly body: ErrorBody;

  constructor(body: ErrorBody, status: number) {
    super('message' in body ? body.message : body.details);
    this.status = status;
    this.body = body;
  }
}

/** What went wrong outside a request, in words the learner can act on. */
export class LearnerError extends Error {
  override name = 'LearnerError';
}

/** What went wrong in the learner's words, and for a bug, in a developer's too, for Copy details. */
export type Problem = { message: string; details?: string };

// Copy details and a link to the site's help page follow it, and the page says how to report a bug.
// Restarting is safe, since the add-on keeps the word in progress.
export const APP_BUG_MESSAGE =
  'Try again. If you see this message again, restart Anki. The card helper keeps your word.';

/** What to show for `error`, which is the app's bug unless something worded it for the learner. */
export function describeError(error: unknown): Problem {
  if (isForLearner(error)) return { message: error.message };
  return { message: APP_BUG_MESSAGE, details: String(error) };
}

function isForLearner(error: unknown): error is Error {
  return (
    error instanceof LearnerError ||
    error instanceof AiError ||
    (error instanceof RouteError && 'message' in error.body)
  );
}

async function failure(path: string, response: Response): Promise<RouteError> {
  const { status } = response;
  const body = errorBodySchema.safeParse(await response.json().catch(() => undefined));
  const refusal = body.success ? body.data : { details: 'no reason given' };
  if ('message' in refusal) return new RouteError(refusal, status);
  return new RouteError({ details: `${path} answered ${status}: ${refusal.details}` }, status);
}

// Every request the page makes under `/api/`, except Claude's, which the SDK sends from `ai/ask.ts`.
function send(path: string, init?: BridgeRequest, fetch = globalThis.fetch): Promise<Response> {
  return isInsideAnki() ? askAnki(path, init) : fetch(path, init);
}

export async function getJson<T>(path: string, fetch?: typeof globalThis.fetch): Promise<T> {
  const response = await send(path, undefined, fetch);
  if (!response.ok) throw await failure(path, response);
  return (await response.json()) as T;
}

export async function getBlob(path: string): Promise<Blob> {
  const response = await send(path);
  if (!response.ok) throw await failure(path, response);
  return response.blob();
}

export async function postJsonForReply<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(path, response);
  return (await response.json()) as T;
}
