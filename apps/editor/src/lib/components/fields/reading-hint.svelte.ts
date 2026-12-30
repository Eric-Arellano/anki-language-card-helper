// The Reading hint of a word whose spelling has other readings, which the app drafts. The hint is the
// app's while it reads exactly as the app would write it. It then follows the word as it changes.
// Any other text is left alone, so nothing has to record who wrote it. A learner's choice of no hint
// holds until the hint that the app would write changes, since the choice was about those readings.
// *Rejected: a button that fills in the draft, because every such word needs a hint and the draft is good
// enough to keep, so it would only add a click.*

import type { Held } from '@anki-hebrew/card/changed-from.ts';
import type { Homograph, SpelledWord } from '@anki-hebrew/card/checks/homographs.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { draftReadingHint, isNoReadingHint } from '@anki-hebrew/card/reading-hint.ts';
import { untrack } from 'svelte';
import { fetchHomographs } from '#lib/api/dictionary.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type ReadingHintState = ReturnType<typeof createReadingHint>;

export type OtherReadings = {
  /** Without niqqud, as it was looked up. */
  word: string;
  homographs: readonly Homograph[];
  /** The hint that the app would write. */
  hint: string;
};

type Answer =
  | { kind: 'found'; others: OtherReadings | undefined }
  | { kind: 'failed'; problem: Problem };

async function findOtherReadings(note: SpelledWord): Promise<Answer> {
  try {
    const search = await fetchHomographs(note);
    const hint = draftReadingHint(note.partOfSpeech, search);
    const others = hint === undefined ? undefined : { ...search, word: note.word, hint };
    return { kind: 'found', others };
  } catch (error) {
    return { kind: 'failed', problem: describeError(error) };
  }
}

/** The Reading hint of `draft`, which must be a state proxy, since the app writes its hint there. */
export function createReadingHint({
  draft,
  held,
  spelledWord,
  isNewWord,
}: {
  draft: CardDraft;
  // The word as Anki holds it.
  held: () => Held<CardDraft>;
  // What to look up, or `undefined` while the word can't be yet.
  spelledWord: () => SpelledWord | undefined;
  // Only a new word's blank hint is filled in, since a word opened from Anki would then hold a change
  // that the learner didn't make.
  isNewWord: boolean;
}) {
  const search = searchAfterTyping(spelledWord, findOtherReadings);
  // The last answer holds while a search runs again, so the hint and the readings don't flicker.
  let answer: Answer | undefined = $state.raw();
  let answeredSearch: typeof search.current = $state.raw();
  // What the hint reads if it is still the app's: blank before the first draft, or for a word that
  // needs no hint.
  let written: string | undefined = $state(isNewWord ? '' : undefined);

  const text = $derived(draft.edits.readingHint ?? '');
  const others = $derived.by(() => (answer?.kind === 'found' ? answer.others : undefined));
  const isDraft = $derived.by(() => others !== undefined && text === others.hint);
  const isTheApps = $derived.by(() => isDraft || text === written);
  const isBlank = $derived(text.trim() === '');
  const isDeclined = $derived(isNoReadingHint(text));
  // Whether a word that needs no hint had one when last looked up. Clearing the hint doesn't look the
  // word up again, so the section never goes away under the cursor.
  let isExtra = $state(untrack(() => !isBlank && !isDeclined));

  function take(next: Answer | undefined) {
    const wasTheApps = isTheApps;
    const before = others;
    answer = next;
    // Never on the first answer, so opening a word leaves its choice alone.
    const isOutdatedChoice = isDeclined && before !== undefined && before.hint !== others?.hint;
    const follows = wasTheApps || isOutdatedChoice;
    written = follows ? (others?.hint ?? '') : undefined;
    if (follows) {
      // Deleted rather than blank, so that a word emptied again counts as untouched.
      if (others === undefined) delete draft.edits.readingHint;
      else draft.edits.readingHint = others.hint;
    }
    isExtra = others === undefined && !isBlank && !isDeclined;
  }

  $effect(() => {
    const asked = search.current;
    let superseded = false;
    async function takeAnswer() {
      const next = await asked;
      if (superseded || next === undefined) return;
      take(next);
      answeredSearch = asked;
    }
    if (asked === undefined) untrack(() => take(undefined));
    else takeAnswer();
    return () => {
      superseded = true;
    };
  });

  return {
    /** The word's other readings, or `undefined` when it has none, and so needs no hint. */
    get others(): OtherReadings | undefined {
      return others;
    },

    /** Why the last search for them failed. */
    get problem(): Problem | undefined {
      return answer?.kind === 'failed' ? answer.problem : undefined;
    },

    /**
     * Whether the form shows the hint, which most words don't need. A hint that Anki holds shows even
     * once it is emptied, so the learner sees what a save would remove.
     */
    get isShown(): boolean {
      const inAnki = held()?.edits.readingHint ?? '';
      const isInAnki = inAnki.trim() !== '' && !isNoReadingHint(inAnki);
      return others !== undefined || answer?.kind === 'failed' || isExtra || isInAnki;
    },

    /** Whether the hint is still the app's draft. */
    get isDraft(): boolean {
      return isDraft;
    },

    /** Whether the learner chose to show no hint. */
    get isDeclined(): boolean {
      return isDeclined;
    },

    /** Whether the word needs a hint, and has neither one nor a choice to show none. */
    get isMissing(): boolean {
      return others !== undefined && isBlank;
    },

    /** Whether a search still running may change the hint, or find that a blank one is needed. */
    get isPending(): boolean {
      const isSearching = search.current !== undefined && search.current !== answeredSearch;
      return isSearching && (isTheApps || isBlank || isDeclined);
    },
  };
}
