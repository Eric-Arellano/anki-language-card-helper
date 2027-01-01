import { AnkiError } from '@anki-hebrew/anki/client.ts';
import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import { readStoredMedia } from '#lib/anki/media.ts';
import { readOnlyAnki } from '#lib/api/anki/reads.ts';
import { fetchForvoBytes } from '#lib/api/forvo.ts';
import { levelVolume } from '#lib/media/level-volume.ts';

/** Points an `<img>` or `<audio>` at `attachment`, for as long as the element shows it. */
export function showingAttachment(attachment: Attachment) {
  return (element: HTMLImageElement | HTMLAudioElement) => {
    if (attachment.kind === 'stored') {
      return showOnceRead(element, readShowableMedia(attachment.filename));
    }
    return element instanceof HTMLAudioElement
      ? showOnceRead(element, levelVolume(attachment.blob))
      : showBlob(element, attachment.blob);
  };
}

/**
 * Points an `<audio>` at the Forvo download `filename`, for as long as the element shows it. The
 * page fetches the bytes itself, because a `src` under `/api/` is a request the browser makes,
 * which the add-on's bridge can't carry.
 */
export function playingForvoDownload(filename: string) {
  // A file that can't be read leaves the player empty, and Attach says why.
  return (element: HTMLAudioElement) =>
    showOnceRead(
      element,
      fetchForvoBytes(filename)
        .then(levelVolume)
        .catch(() => undefined),
    );
}

function showOnceRead(
  element: HTMLImageElement | HTMLAudioElement,
  reading: Promise<Blob | undefined>,
) {
  let stopShowing: (() => void) | undefined;
  let shown = true;
  void reading.then((blob) => {
    if (shown && blob !== undefined) stopShowing = showBlob(element, blob);
  });
  return () => {
    shown = false;
    stopShowing?.();
  };
}

// A file Anki can't give leaves the element empty.
async function readShowableMedia(filename: string): Promise<Blob | undefined> {
  try {
    return await readStoredMedia(readOnlyAnki, filename);
  } catch (error) {
    if (error instanceof AnkiError) return undefined;
    throw error;
  }
}

function showBlob(element: HTMLImageElement | HTMLAudioElement, blob: Blob) {
  const url = URL.createObjectURL(blob);
  element.src = url;
  return () => URL.revokeObjectURL(url);
}
