import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';

/** Waits until whatever a pause in typing sets off has happened, to check that something didn't. */
export async function outlastTypingPause(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS * 5));
}
