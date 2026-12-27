import { z } from 'zod';
import { askAnki, type BridgeRequest, isInsideAnki } from './bridge.ts';

// `LearnerFacingError` in the add-on's `api_response.py` sends a message, and `AppBug` sends details.
const errorBodySchema = z.union([
  z.object({ message: z.string() }),
  z.object({ details: z.string() }),
]);

export type ErrorBody = z.infer<typeof errorBodySchema>;

/** The add-on answered a request with an error, either the learner's to act on or a bug. */
export class AddonError extends Error {
  override name = 'AddonError';
  readonly status: number;
  readonly body: ErrorBody;

  constructor(body: ErrorBody, status: number) {
    super('message' in body ? body.message : body.details);
    this.status = status;
    this.body = body;
  }
}

async function addonError(path: string, response: Response): Promise<AddonError> {
  const { status } = response;
  const body = errorBodySchema.safeParse(await response.json().catch(() => undefined));
  const error = body.success ? body.data : { details: 'no reason given' };
  if ('message' in error) return new AddonError(error, status);
  return new AddonError({ details: `${path} answered ${status}: ${error.details}` }, status);
}

// Every request the page makes under `/api/`, except Claude's, which the SDK sends from `ai/ask.ts`.
function send(path: string, init?: BridgeRequest, fetch = globalThis.fetch): Promise<Response> {
  return isInsideAnki() ? askAnki(path, init) : fetch(path, init);
}

export async function getJson<T>(path: string, fetch?: typeof globalThis.fetch): Promise<T> {
  const response = await send(path, undefined, fetch);
  if (!response.ok) throw await addonError(path, response);
  return (await response.json()) as T;
}

export async function getBlob(path: string): Promise<Blob> {
  const response = await send(path);
  if (!response.ok) throw await addonError(path, response);
  return response.blob();
}

export async function sendDelete(path: string): Promise<void> {
  const response = await send(path, { method: 'DELETE' });
  if (!response.ok) throw await addonError(path, response);
}

export async function postJsonForReply<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await addonError(path, response);
  return (await response.json()) as T;
}
