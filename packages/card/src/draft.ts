// Everything the editor holds of the card itself, which a note loaded from Anki would fill. The
// dictionary entry picked and Anki's status belong to the session, not the card, so they stay out.

import type { Attachment, RecordedForm } from './attachments.ts';
import { blankExample, type Example } from './examples.ts';
import { type CardInputsDraft, emptyInputsDraft } from './inputs.ts';
import { meaningsOnCard } from './meanings/line.ts';
import type { ShownField } from './note/shown-fields.ts';
import { blankTrickyForm, type TrickyForms } from './tricky-forms.ts';

// A recording of each form the note quizzes: the word, and a verb's past, since neither form
// predicts the other. Either may be blank.
export type Recordings = Record<RecordedForm, Attachment | undefined>;

export type MediaDraft = {
  images: Attachment[];
  // The verb past's recording is kept while the note holds no past, as the past's inputs are.
  audio: Recordings;
};

/**
 * The fields with a textarea, as the learner typed them. An untouched one is blank and never missing,
 * so that emptying it again is no change. `Examples` has a row each instead.
 */
export type Edits = Record<Exclude<ShownField, 'examples'>, string>;

export type CardDraft = {
  inputs: CardInputsDraft;
  edits: Edits;
  // Kept while another part of speech hides them.
  trickyForms: TrickyForms;
  examples: Example[];
  media: MediaDraft;
};

export function emptyCardDraft(): CardDraft {
  return {
    inputs: emptyInputsDraft(),
    edits: { readingHint: '', forms: '', comments: '' },
    trickyForms: [blankTrickyForm(), blankTrickyForm()],
    examples: [blankExample()],
    media: {
      images: [],
      audio: { word: undefined, verbPast: undefined },
    },
  };
}

// Plain objects and arrays by their contents, and anything else, like an attachment's blob, by
// identity.
export function isSameValue(a: unknown, b: unknown): boolean {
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
    return start[form] === undefined &&
      recording?.kind === 'new' &&
      recording.foundFor !== undefined
      ? undefined
      : recording;
  }
  return { word: kept('word'), verbPast: kept('verbPast') };
}

// A definition Wiktionary offers counts as nothing typed until it is on the card.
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
