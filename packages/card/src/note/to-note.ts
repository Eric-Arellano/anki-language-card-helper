import { textareaToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import { imagesToAnkiFieldHtml, soundToAnkiField } from '@anki-hebrew/anki/media.ts';
import {
  FIELDS,
  type FieldValues,
  TRICKY_FORM_FIELDS,
  type TrickyFormPrompt,
  toAnkiFields,
} from '@anki-hebrew/anki/note-type.ts';
import type { Attachment, NewAttachment } from '../attachments.ts';
import {
  type CardDraft,
  type Edits,
  emptyCardDraft,
  type MediaDraft,
  type Recordings,
} from '../draft.ts';
import { examplesToAnkiFieldHtml } from '../examples.ts';
import { completeInputs, holdsVerbPast } from '../inputs.ts';
import type { OtherWords } from '../meanings/other-words.ts';
import { formsOver } from '../parts-of-speech/forms.ts';
import { type TrickyForm, takesTrickyForms } from '../tricky-forms.ts';
import { wordUsage } from '../word-forms.ts';
import { composeFields } from './compose.ts';
import { fieldsShownFor, type ShownField } from './shown-fields.ts';

type AttachmentsByField = Partial<
  Record<'images' | 'audio' | TrickyFormPrompt, readonly Attachment[]>
>;

// In the order Anki plays them, which is also how `draftFromNote` tells them apart.
function recordingsInNote({ word, verbPast }: Recordings, withVerbPast: boolean): Attachment[] {
  return [word, ...(withVerbPast ? [verbPast] : [])].filter((recording) => recording !== undefined);
}

/**
 * What decides which media the note holds: its tricky forms, or none while the part of speech hides
 * them, and whether it holds a past.
 */
export type MediaShown = { trickyForms: readonly TrickyForm[]; withVerbPast: boolean };

function attachmentsReachingNote(
  media: MediaDraft,
  { trickyForms, withVerbPast }: MediaShown,
): AttachmentsByField {
  return {
    images: media.images,
    audio: recordingsInNote(media.audio, withVerbPast),
    ...Object.fromEntries(
      TRICKY_FORM_FIELDS.map(({ prompt }, index) => [prompt, trickyForms[index]?.images ?? []]),
    ),
  };
}

// A hidden field gets only what composition gives it, so an edit made under another part of speech,
// such as forms typed for a number before switching to noun, never reaches Anki.
function typedTexts(
  edits: Edits,
  shownFields: readonly ShownField[],
  trickyForms: readonly TrickyForm[],
): FieldValues {
  return Object.fromEntries([
    ...Object.entries(edits).filter(([field]) => shownFields.some((shown) => shown === field)),
    ...trickyForms.flatMap(({ prompt, answer }, index) => {
      const fields = TRICKY_FORM_FIELDS[index];
      return fields === undefined
        ? []
        : [
            [fields.prompt, prompt],
            [fields.answer, answer],
          ];
    }),
  ]);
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
 * Every field as Anki will hold it: what the learner typed in it, else what composition gives it,
 * followed by its media under the names Anki holds them as: a new file's from `storedAs`, which
 * maps each name requested to the one Anki used.
 */
export function noteFields({
  composed,
  edits,
  shownFields,
  trickyForms = [],
  withVerbPast = false,
  media = emptyCardDraft().media,
  storedAs = new Map(),
}: {
  composed: FieldValues;
  edits: Edits;
  shownFields: readonly ShownField[];
  trickyForms?: readonly TrickyForm[];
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
  const attachments = attachmentsReachingNote(media, { trickyForms, withVerbPast });
  const mediaHtml: FieldValues = Object.fromEntries(
    Object.entries(attachments).map(([field, list]) => {
      const names = list.map(storedName);
      return [
        field,
        field === 'audio' ? names.map(soundToAnkiField).join('') : imagesToAnkiFieldHtml(names),
      ];
    }),
  );

  const typed = typedTexts(edits, shownFields, trickyForms);
  return toAnkiFields((field) => {
    const edit = typed[field];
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
  { inputs, edits, trickyForms, examples, media }: CardDraft,
  heldFields: Readonly<Record<string, string>> = {},
): NoteToSave {
  const completed = completeInputs(inputs);
  const shown: MediaShown = {
    trickyForms: takesTrickyForms(inputs.partOfSpeech) ? trickyForms : [],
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
      noteFields({
        composed: composedNaming(otherWords),
        edits,
        shownFields: fieldsShownFor(inputs.partOfSpeech),
        media,
        ...shown,
        storedAs,
      }),
  };
}
