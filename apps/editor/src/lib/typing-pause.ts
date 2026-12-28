// Waits for typing to pause, so each keystroke doesn't send a request.

// The component tests and the screenshots set a shorter one, in `vite.config.ts` and
// `e2e/setup/global-setup.ts`, since they would spend much of their time waiting it out.
export const TYPING_PAUSE_MS = Number(import.meta.env.VITE_TYPING_PAUSE_MS ?? 300);

/** What `request` answers once typing pauses on `typed`, or `undefined` if `latest()` moved on. */
export async function afterTypingPauses<T>(
  typed: string,
  latest: () => string | undefined,
  request: () => Promise<T>,
): Promise<T | undefined> {
  await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS));
  // Typing went on, and the newer request replaces this one.
  if (latest() !== typed) return undefined;
  return request();
}
