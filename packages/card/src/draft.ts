// Everything the editor holds of the card itself, which a note loaded from Anki would fill. The
// dictionary entry picked and Anki's status belong to the session, not the card, so they stay out.

import type { FieldValues, VariantPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { Attachment, RecordedForm } from './attachments.ts';
import { blankExample, type Example } from './examples.ts';
import {
  type CardInputsDraft,
  emptyInputsDraft,
  inputName,
  missingInputs,
  type RequiredInput,
} from './inputs.ts';
import { meaningsOnCard } from './meanings/line.ts';

// A recording of each form the note quizzes: the word, and a verb's past, since neither form
// predicts the other. Either may be blank.
export type Recordings = Record<RecordedForm, Attachment | undefined>;

export type MediaDraft = {
  images: Attachment[];
  noImage: boolean;
  // Kept while another part of speech hides the variants, as their text is.
  promptImages: Record<VariantPrompt, Attachment[]>;
  // The verb past's recording is kept while the note holds no past, as the past's inputs are.
  audio: Recordings;
};

export type CardDraft = {
  inputs: CardInputsDraft;
  // Each shown field's textarea, as the human typed it.
  edits: FieldValues;
  // `Examples`, a row each, which has no textarea in `edits`.
  examples: Example[];
  media: MediaDraft;
};

export function emptyCardDraft(): CardDraft {
  return {
    inputs: emptyInputsDraft(),
    edits: {},
    examples: [blankExample()],
    media: {
      images: [],
      noImage: false,
      promptImages: { variant1Prompt: [], variant2Prompt: [] },
      audio: { word: undefined, verbPast: undefined },
    },
  };
}

/** An input that can block handing a draft off: a required one, or the word's images. */
export type NeededInput = RequiredInput | 'images';

/** The inputs that still block handing `draft` off, in the order the editor shows them. */
export function stillNeeded({ inputs, media }: CardDraft): NeededInput[] {
  // Images are how the human learns, so skipping one is a choice they make, not a slip. It stays a
  // choice because a word like גם has nothing to picture, and a hard rule would force a junk image.
  const images = media.images.length === 0 && !media.noImage ? (['images'] as const) : [];
  return [...missingInputs(inputs), ...images];
}

/** How the editor's messages name `input` of `inputs`. */
export function neededName(input: NeededInput, inputs: CardInputsDraft): string {
  if (input === 'images') return 'image';
  return inputName(input, inputs);
}

// Plain objects and arrays by their contents, and anything else, like an attachment's blob, by
// identity.
function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isPlainContainer(a) || !isPlainContainer(b) || Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) =>
    isSameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  );
}

function isPlainContainer(value: unknown): value is object {
  return (
    Array.isArray(value) ||
    (typeof value === 'object' &&
      value !== null &&
      Object.getPrototypeOf(value) === Object.prototype)
  );
}

/**
 * `draft` as it is now, which later edits leave alone. It shares each attachment's blob, since a
 * draft is compared by them, where Svelte's `$state.snapshot` would make another.
 */
export function copyDraft(draft: CardDraft): CardDraft {
  return copyValue(draft) as CardDraft;
}

function copyValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyValue);
  if (!isPlainContainer(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, copyValue(each)]));
}

// A recording found in Downloads where `start` had none follows from the spelling typed, as the
// word itself does, so it counts as nothing typed.
function withoutFoundAudio(start: Recordings, now: Recordings): Recordings {
  function kept(form: RecordedForm) {
    const recording = now[form];
    return start[form] === undefined && recording?.kind === 'new' && recording.foundInDownloads
      ? undefined
      : recording;
  }
  return { word: kept('word'), verbPast: kept('verbPast') };
}

// A definition Wiktionary offers counts as nothing typed until it is checked.
function withoutUnchecked(inputs: CardInputsDraft) {
  return { ...inputs, meanings: meaningsOnCard(inputs.meanings) };
}

/** Whether nothing has been typed, chosen or attached since `draft` was empty. */
export function isUntouched(draft: CardDraft): boolean {
  return isSameValue({ ...draft, inputs: withoutUnchecked(draft.inputs) }, emptyCardDraft());
}

/** Whether `now` differs from `start`, the draft the editor began with, in more than its word. */
export function changedBeyondWord(start: CardDraft, now: CardDraft): boolean {
  return !isSameValue(
    {
      ...now,
      inputs: { ...withoutUnchecked(now.inputs), word: start.inputs.word },
      media: { ...now.media, audio: withoutFoundAudio(start.media.audio, now.media.audio) },
    },
    { ...start, inputs: withoutUnchecked(start.inputs) },
  );
}

/** Whether `now` holds anything typed, chosen or attached that `start` doesn't. */
export function hasChanged(start: CardDraft, now: CardDraft): boolean {
  return now.inputs.word !== start.inputs.word || changedBeyondWord(start, now);
}
