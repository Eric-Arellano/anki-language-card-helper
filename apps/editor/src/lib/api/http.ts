import { z } from 'zod';
import { askAnki, type BridgeRequest, isInsideAnki } from './bridge.ts';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** What only whoever set up the app can act on, for Copy details, if `error` carries any. */
export function errorDetails(error: unknown): string | undefined {
  return error instanceof RouteError ? error.body.details : undefined;
}

const errorBodySchema = z.object({
  message: z.string(),
  // For whoever set up the app, when only they can fix what `message` says.
  details: z.string().optional(),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;

/** The add-on refused the request, with the body and status it answered. */
export class RouteError extends Error {
  override name = 'RouteError';
  readonly status: number;
  readonly body: ErrorBody;

  constructor(body: ErrorBody, status: number) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

async function failure(response: Response): Promise<RouteError> {
  const body = errorBodySchema.safeParse(await response.json().catch(() => undefined));
  return new RouteError(
    body.success ? body.data : { message: `The server answered ${response.status}` },
    response.status,
  );
}

// Every request the page makes under `/api/`, except Claude's, which the SDK sends from `ai/ask.ts`.
function send(path: string, init?: BridgeRequest, fetch = globalThis.fetch): Promise<Response> {
  return isInsideAnki() ? askAnki(path, init) : fetch(path, init);
}

export async function getJson<T>(path: string, fetch?: typeof globalThis.fetch): Promise<T> {
  const response = await send(path, undefined, fetch);
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

export async function getBlob(path: string): Promise<Blob> {
  const response = await send(path);
  if (!response.ok) throw await failure(response);
  return response.blob();
}

export async function postJsonForReply<T>(path: string, body: unknown): Promise<T> {
  const response = await send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}
