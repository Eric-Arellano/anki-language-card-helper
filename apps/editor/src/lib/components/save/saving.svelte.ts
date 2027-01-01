// Where a save stands, and what moves it on: a review, a check, and what Anki answers.

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { OtherNoteChange } from '@anki-hebrew/card/meanings/other-notes.ts';
import type { OtherWords } from '@anki-hebrew/card/meanings/other-words.ts';
import type { NoteToSave } from '@anki-hebrew/card/note/to-note.ts';
import type { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import { addNote, type LoadedNote, type OtherNote, saveNote } from '#lib/api/anki/notes.ts';
import { AddonError } from '#lib/api/http.ts';
import { storeAttachments } from '#lib/media/store-attachments.ts';
import { describeError, describeFailure, type Failure } from '#lib/problem.ts';
import type { DeckWords } from '../meanings/deck-words.svelte.ts';

export const FOUND_SINCE_REVIEW =
  'The card helper just found a word in your deck with the same English. Check what will change, and then try again.';

/** What to save, and the draft it was made from. */
export type WordToSave = NoteToSave & { draft: CardDraft };

// *Rejected: a value for the review and another for the outcome, because the bar shows only one at a
// time, and two values could disagree.*
export type SavingStatus =
  | { kind: 'idle' }
  // `reopenedBecause` says why a confirmed review is open again, with Anki unchanged.
  | { kind: 'reviewing'; withClaude: boolean; reopenedBecause?: string }
  // A check the learner asked for outside a review, which saves nothing.
  | { kind: 'checked' }
  | { kind: 'sending' }
  | { kind: 'added' }
  | { kind: 'saved' }
  | { kind: 'duplicate'; message: string }
  | { kind: 'stale'; message: string }
  | Failure;

// What Anki writes. A word that someone edited in Anki stays as it is.
function notesToChange(changes: readonly OtherNoteChange[]): OtherNote[] {
  return changes.flatMap(({ noteId, mod, newMeaningsHtml }) =>
    newMeaningsHtml === undefined ? [] : { noteId, mod, meanings: newMeaningsHtml },
  );
}

function wereAllReviewed(reviewed: readonly OtherNote[], found: readonly OtherNote[]): boolean {
  return found.every(({ noteId, meanings }) =>
    reviewed.some((other) => other.noteId === noteId && other.meanings === meanings),
  );
}

/**
 * The fields of `word` as a review shows them, where a new file goes by the name requested, since it
 * isn't stored yet.
 */
export function fieldsToReview({ attachments, fieldsWith }: WordToSave, otherWords?: OtherWords) {
  return fieldsWith(new Map(attachments.map(({ filename }) => [filename, filename])), otherWords);
}

/** Adds `word` to Anki, or saves it to `heldNote` once there is one. */
export function createSaving({
  word,
  deckWords,
  heldNote,
  cardTypesToSuspend,
  cardTypesToUnsuspend,
  isBlocked,
  claudeReady,
  check,
  onsaved,
  onloadagain,
}: {
  // An edit replaces the word and never changes it, so a save reads it once, as it starts.
  word: () => WordToSave;
  // The deck's other words, which the cards name and which name this word back.
  deckWords: () => Pick<DeckWords, 'naming' | 'settledNaming' | 'searchAgain'>;
  heldNote: () => LoadedNote | undefined;
  cardTypesToSuspend: () => readonly OptionalCardType[];
  cardTypesToUnsuspend: () => readonly OptionalCardType[];
  isBlocked: () => boolean;
  claudeReady: () => boolean;
  check: ReturnType<typeof createNoteCheck>;
  // Once Anki holds the note. `heldNote` has to return it from then on, so that the next save
  // updates it rather than adding another.
  onsaved: (note: LoadedNote, draft: CardDraft) => void;
  onloadagain: () => Promise<void>;
}) {
  let status: SavingStatus = $state.raw({ kind: 'idle' });

  // In closures, since outside one TypeScript narrows `status` to its initial value.
  const canReview = $derived.by(() => !isBlocked() && status.kind !== 'sending');
  const reviewOutdated = $derived.by(
    () => claudeReady() && status.kind === 'reviewing' && status.withClaude && check.outdated,
  );

  // Attachments are stored here rather than on attach, so an abandoned draft leaves nothing in Anki.
  async function send({ allowDuplicate }: { allowDuplicate: boolean }): Promise<void> {
    if (isBlocked()) return;
    const held = heldNote();
    const { draft, attachments, fieldsWith } = word();
    const suspended = cardTypesToSuspend();
    const unsuspended = cardTypesToUnsuspend();
    const reviewed = notesToChange(deckWords().naming.otherNoteChanges);
    const withClaude = status.kind === 'reviewing' && status.withClaude;
    status = { kind: 'sending' };
    try {
      const { names, otherNoteChanges } = await deckWords().settledNaming();
      const otherNotes = notesToChange(otherNoteChanges);
      // The learner confirmed before the search answered, and no other word changes unseen.
      if (!wereAllReviewed(reviewed, otherNotes)) {
        status = { kind: 'reviewing', withClaude, reopenedBecause: FOUND_SINCE_REVIEW };
        return;
      }
      const withTheWord = { cardTypesToSuspend: suspended, otherNotes };
      const fields = fieldsWith(await storeAttachments(attachments), names);
      const note =
        held === undefined
          ? await addNote(fields, { allowDuplicate, ...withTheWord })
          : await saveNote(held, changedFields(held.fields, fields), {
              ...withTheWord,
              cardTypesToUnsuspend: unsuspended,
            });
      onsaved(note, draft);
      // The other words have since changed too, which a next save has to go by.
      deckWords().searchAgain();
      status = { kind: held === undefined ? 'added' : 'saved' };
    } catch (error) {
      if (error instanceof AddonError && error.status === 409) {
        const { message } = describeError(error);
        status = { kind: held === undefined ? 'duplicate' : 'stale', message };
        return;
      }
      if (error instanceof AddonError && error.status === 412) {
        deckWords().searchAgain();
        status = { kind: 'reviewing', withClaude, reopenedBecause: describeError(error).message };
        return;
      }
      status = describeFailure(
        held === undefined ? "Anki couldn't add this word." : "Anki couldn't save your changes.",
        error,
      );
    }
  }

  // Only once Claude has answered, so its findings are seen before the note is saved. A failed
  // check doesn't hold the save, since the check only advises.
  async function confirm(): Promise<void> {
    if (check.checking?.kind !== 'checking') await send({ allowDuplicate: false });
  }

  return {
    get status(): SavingStatus {
      return status;
    },

    get canReview(): boolean {
      return canReview;
    },

    /**
     * Whether the note changed after Claude was asked about it in this review. Never once Claude is
     * off, since it can't check the change.
     */
    get reviewOutdated(): boolean {
      return reviewOutdated;
    },

    /**
     * Every add and save is reviewed, so a save shows what it will change, and Claude checks the note
     * unless the learner skips it. The part of speech is a required input, so a note that isn't
     * blocked always has a check.
     */
    review({ withClaude }: { withClaude: boolean }): void {
      if (!canReview) return;
      if (withClaude) check.ask();
      else check.abandon();
      status = { kind: 'reviewing', withClaude };
    },

    /** Checks the note without a review, even when nothing differs from Anki. */
    checkOnly(): void {
      if (status.kind === 'sending') return;
      status = { kind: 'checked' };
      check.ask();
    },

    /** Checks a fix within the review, so that the review doesn't start over. */
    async recheck({ thenConfirm }: { thenConfirm: boolean }): Promise<void> {
      await check.ask();
      // The learner has seen the review already, so a clean answer needs no second look. Anything
      // Claude finds, a failed check, or an edit made while Claude was checking holds the save.
      if (!thenConfirm || status.kind !== 'reviewing' || check.outdated) return;
      if (check.checking?.kind === 'checked' && check.checking.findings.length === 0) {
        await confirm();
      }
    },

    confirm,

    async confirmWithoutCheck(): Promise<void> {
      check.abandon();
      await confirm();
    },

    cancel(): void {
      check.abandon();
      status = { kind: 'idle' };
    },

    /** Adds the word although Anki holds a note with the same Hebrew. */
    async addAnyway(): Promise<void> {
      await send({ allowDuplicate: true });
    },

    /** Replaces the draft with the note as Anki now holds it. */
    async loadAgain(): Promise<void> {
      try {
        await onloadagain();
      } catch (error) {
        status = describeFailure("The card helper couldn't load this word again.", error);
      }
    },
  };
}
