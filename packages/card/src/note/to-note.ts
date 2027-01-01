import { textareaToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import { imagesToAnkiFieldHtml, soundToAnkiField } from '@anki-hebrew/anki/media.ts';
import {
  FIELDS,
  type FieldKey,
  type FieldValues,
  type TrickyFormPrompt,
  toAnkiFields,
} from '@anki-hebrew/anki/note-type.ts';
import type { Attachment, NewAttachment } from '../attachments.ts';
import type { CardDraft, MediaDraft, Recordings } from '../draft.ts';
import { examplesToAnkiFieldHtml } from '../examples.ts';
import { completeInputs, holdsVerbPast } from '../inputs.ts';
import type { OtherWords } from '../meanings/other-words.ts';
import { formsOver } from '../parts-of-speech/forms.ts';
import { TRICKY_FORM_PROMPTS } from '../tricky-forms.ts';
import { wordUsage } from '../word-forms.ts';
import { composeFields } from './compose.ts';
import { fieldsShownFor } from './shown-fields.ts';

type AttachmentsByField = Partial<
  Record<'images' | 'audio' | TrickyFormPrompt, readonly Attachment[]>
>;

// In the order Anki plays them, which is also how `draftFromNote` tells them apart.
function recordingsInNote({ word, verbPast }: Recordings, withVerbPast: boolean): Attachment[] {
  return [word, ...(withVerbPast ? [verbPast] : [])].filter((recording) => recording !== undefined);
}

/** Where the note's media go: the fields shown, and whether the note holds a past. */
export type MediaShown = { shownFields: readonly FieldKey[]; withVerbPast: boolean };

// A hidden field gets nothing from the learner, so a tricky form's images stay out while another
// part of speech hides the tricky forms, just as their text does, and the past's recording while
// the note holds no past. `Images` and `Audio` are never shown as a textarea, and always reach the
// note.
function attachmentsReachingNote(
  media: MediaDraft,
  { shownFields, withVerbPast }: MediaShown,
): AttachmentsByField {
  return {
    images: media.images,
    audio: recordingsInNote(media.audio, withVerbPast),
    ...Object.fromEntries(
      TRICKY_FORM_PROMPTS.filter((prompt) => shownFields.includes(prompt)).map((prompt) => [
        prompt,
        media.promptImages[prompt],
      ]),
    ),
  };
}

/** Each new file the note will hold, once, to store before its fields can be composed. */
export function attachmentsToStore(media: MediaDraft, shown: MediaShown): NewAttachment[] {
  const all = Object.values(attachmentsReachingNote(media, shown))
    .flat()
    .filter((attachment) => attachment.kind === 'new');
  return all.filter(
    ({ filename }, index) => all.findIndex((a) => a.filename === filename) === index,
  );
}

/**
 * Every field as Anki will hold it: a shown field's edit, else what composition gives it,
 * followed by its media under the names Anki holds them as: a new file's from `storedAs`, which
 * maps each name requested to the one Anki used.
 */
export function noteFields({
  composed,
  edits,
  shownFields,
  withVerbPast = false,
  media,
  storedAs = new Map(),
}: {
  composed: FieldValues;
  edits: FieldValues;
  shownFields: readonly FieldKey[];
  withVerbPast?: boolean;
  media?: MediaDraft;
  storedAs?: ReadonlyMap<string, string>;
}): Record<string, string> {
  function storedName(attachment: Attachment): string {
    if (attachment.kind === 'stored') return attachment.filename;
    const name = storedAs.get(attachment.filename);
    if (name === undefined) throw new Error(`${attachment.filename} was never stored`);
    return name;
  }
  const attachments =
    media === undefined ? {} : attachmentsReachingNote(media, { shownFields, withVerbPast });
  const mediaHtml: FieldValues = Object.fromEntries(
    Object.entries(attachments).map(([field, list]) => {
      const names = list.map(storedName);
      return [
        field,
        field === 'audio' ? names.map(soundToAnkiField).join('') : imagesToAnkiFieldHtml(names),
      ];
    }),
  );

  // A hidden field gets only what composition gives it, so an edit made under another part of
  // speech, such as forms typed for a number before switching to noun, never reaches Anki.
  return toAnkiFields((field) => {
    const edit = shownFields.includes(field) ? edits[field] : undefined;
    const text = edit === undefined ? composed[field] : textareaToAnkiFieldHtml(edit);
    return `${text ?? ''}${mediaHtml[field] ?? ''}`;
  });
}

export type NoteToSave = {
  /** Each file the note will hold that Anki doesn't yet, once. */
  attachments: readonly NewAttachment[];
  /**
   * Every field, keyed by Anki name. Fields need the names Anki stored the media under, which only
   * exist once it has been stored, so this takes each name requested to the one Anki used. It takes
   * the deck's other words too, since a save may still be waiting for the search that finds them.
   */
  fieldsWith: (
    storedAs: ReadonlyMap<string, string>,
    otherWords?: OtherWords,
  ) => Record<string, string>;
};

/**
 * The note `draft` saves as, over the fields Anki holds for it, or over none for a new note. While
 * a required input is missing, the inputs fill no field, not even `Word`.
 */
export function noteToSave(
  { inputs, edits, examples, media }: CardDraft,
  heldFields: Readonly<Record<string, string>> = {},
): NoteToSave {
  const completed = completeInputs(inputs);
  const shown: MediaShown = {
    shownFields: fieldsShownFor(inputs.partOfSpeech),
    withVerbPast: holdsVerbPast(inputs),
  };
  function composedNaming(otherWords: OtherWords | undefined): FieldValues {
    const composed = completed === undefined ? {} : composeFields(completed, otherWords);
    return {
      ...composed,
      // The form no longer shows it, so a save would otherwise blank one that Anki holds.
      writingHint: heldFields[FIELDS.writingHint.name] ?? '',
      forms: formsOver(heldFields[FIELDS.forms.name] ?? '', composed.forms ?? ''),
      examples: examplesToAnkiFieldHtml(examples, wordUsage(inputs, edits.forms ?? '')),
    };
  }
  return {
    attachments: attachmentsToStore(media, shown),
    fieldsWith: (storedAs, otherWords) =>
      noteFields({ composed: composedNaming(otherWords), edits, media, ...shown, storedAs }),
  };
}
