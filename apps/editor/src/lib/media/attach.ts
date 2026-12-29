// The one intake for media. Paste, drop and the file picker differ only in how the files arrive,
// so a new source needs nothing here.

import { AnkiError } from '@anki-hebrew/anki/client.ts';
import type { Attachment, NewAttachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import { readStoredMedia } from '#lib/anki/media.ts';
import { readOnlyAnki } from '#lib/api/anki.ts';
import { fetchForvoBytes } from '#lib/api/forvo.ts';
import { encodeImage } from '#lib/media/image.ts';
import { levelVolume } from '#lib/media/level-volume.ts';

/** The files on a clipboard. Most copies carry none, and paste as usual. */
export function pastedFiles(clipboard: DataTransfer | null): File[] {
  return [...(clipboard?.items ?? [])]
    .filter((item) => item.kind === 'file')
    .flatMap((item) => item.getAsFile() ?? []);
}

/**
 * Whether the browser would leave the page to open what is dragged, if nothing takes the drop. A word
 * or link dragged onto a text field lands in the field instead.
 */
export function wouldLeavePage({ dataTransfer, target }: DragEvent): boolean {
  const types = dataTransfer?.types ?? [];
  return types.includes('Files') || (types.includes('text/uri-list') && !isTextField(target));
}

/**
 * Which boxes the files being dragged are for. Before the drop, a browser gives at most their types and
 * never their names, so files of no known type count as images.
 */
export function draggedKinds({ dataTransfer }: DragEvent): { audio: boolean; images: boolean } {
  const types = [...(dataTransfer?.items ?? [])]
    .filter((item) => item.kind === 'file')
    .map((item) => item.type);
  const audio = types.filter((type) => type.startsWith('audio/'));
  return { audio: audio.length > 0, images: types.length === 0 || audio.length < types.length };
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

export function isImage(file: File): boolean {
  return file.type.startsWith('image/');
}

// Sorted out before the images take the rest, which would refuse a recording they can't decode.
// The name counts too, because a file picked or dropped can come with no type.
export function isAudio(file: File): boolean {
  return file.type.startsWith('audio/') || MP3_NAME.test(file.name);
}

const MP3_NAME = /\.mp3$/i;

/**
 * `file` under its own name, or `undefined` unless it is an MP3. Every recording in the deck,
 * like every Forvo download, is an MP3, which plays wherever Anki does.
 */
export function audioAttachment(file: File): NewAttachment | undefined {
  if (!MP3_NAME.test(file.name)) return undefined;
  // The media route takes only a lowercase extension.
  return { kind: 'new', filename: file.name.replace(MP3_NAME, '.mp3'), blob: file };
}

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

/**
 * The field whose images take a paste or drop at `element`: the `data-image-field` of the block
 * holding it, or `undefined` outside every such block, where the word's `Images` takes it.
 */
export function imageFieldAt(element: EventTarget | null): string | undefined {
  if (!(element instanceof Element)) return undefined;
  return element.closest<HTMLElement>('[data-image-field]')?.dataset.imageField;
}

/**
 * The recording a paste or drop at `element` goes to: the `data-recorded-form` of the box holding
 * it, or `undefined` outside every box.
 */
export function recordedFormAt(element: EventTarget | null): RecordedForm | undefined {
  if (!(element instanceof Element)) return undefined;
  const form = element.closest<HTMLElement>('[data-recorded-form]')?.dataset.recordedForm;
  return form === 'word' || form === 'verbPast' ? form : undefined;
}

/**
 * The box that takes a recording pasted or dropped outside every box: the only one, or else the
 * only one still empty. `undefined` when which recording it is would be a guess.
 */
export function boxForStrayRecording(
  boxes: readonly { form: RecordedForm; filled: boolean }[],
): RecordedForm | undefined {
  const [only, ...others] = boxes.length === 1 ? boxes : boxes.filter(({ filled }) => !filled);
  return only !== undefined && others.length === 0 ? only.form : undefined;
}

/** Each of `files` the browser can decode, encoded, and a message naming any it can't. */
export async function encodeImages(
  files: readonly File[],
): Promise<{ encoded: NewAttachment[]; refusal: string | undefined }> {
  const results = await Promise.allSettled(files.map(encodeImage));
  const refused = files.filter((_, index) => results[index]?.status === 'rejected');
  return {
    encoded: results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
    refusal:
      refused.length === 0
        ? undefined
        : `The card helper can't read ${refused.map((file) => file.name).join(', ')} as an image. Choose another image.`,
  };
}

/** `images` followed by `added`, keeping only the first image under each name. */
export function withAttached(
  images: readonly Attachment[],
  added: readonly Attachment[],
): Attachment[] {
  // One image gets one name, so this catches a second paste, and a clipboard offering two formats.
  return [...images, ...added].filter(
    ({ filename }, index, all) => all.findIndex((image) => image.filename === filename) === index,
  );
}
