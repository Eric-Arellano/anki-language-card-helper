import type { NewAttachment } from '@anki-hebrew/card/attachments.ts';
import { storeMedia } from '#lib/api/anki.ts';
import { errorMessage, RouteError } from '#lib/api/http.ts';
import { levelVolume } from '#lib/media/level-volume.ts';

/**
 * Stores each file in Anki's media folder, leveling a recording first, and answers with the name
 * Anki used for each name requested. Storing one twice is harmless, since the same bytes keep the
 * same name.
 */
export async function storeAttachments(
  attachments: readonly NewAttachment[],
): Promise<ReadonlyMap<string, string>> {
  const stored: [requested: string, used: string][] = [];
  try {
    // One at a time, because each body can be megabytes and Anki stores them on its main thread.
    for (const { filename, blob } of attachments) {
      const ready = filename.endsWith('.mp3') ? await levelVolume(blob) : blob;
      stored.push([filename, await storeMedia(filename, ready)]);
    }
  } catch (error) {
    const message = `Not saved, because Anki couldn't store the images or audio. ${errorMessage(error)}`;
    // Still a `RouteError`, so its details reach Copy details.
    throw error instanceof RouteError
      ? new RouteError({ ...error.body, message }, error.status)
      : new Error(message);
  }
  return new Map(stored);
}
