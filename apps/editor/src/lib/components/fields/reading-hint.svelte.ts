// The Reading hint of a word whose spelling has other readings, which the app writes from the readings
// that the learner leaves checked. The hint is the app's while it reads exactly as the app would write it,
// so nothing has to record who wrote it, or which readings were checked. It then follows the word as
// it changes. Any other text is left alone.
// *Rejected: having the learner check the readings, because leaving them all checked is always safe, and
// checking them would add a click to about 1 in 4 words.*

import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { Homograph, SpelledWord } from '@anki-hebrew/card/reading-hint/homographs.ts';
import {
  isNoReadingHint,
  partsInReadingHint,
  type ReadingHintPart,
  readingHintParts,
  writeReadingHint,
} from '@anki-hebrew/card/reading-hint/reading-hint.ts';
import { untrack } from 'svelte';
import { fetchHomographs } from '#lib/api/dictionary.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type ReadingHintState = ReturnType<typeof createReadingHint>;

export type OtherReadings = {
  /** Without niqqud, as it was looked up. */
  word: string;
  /** What each checkbox stands for. Never empty. */
  parts: readonly ReadingHintPart[];
};

type Answer =
  | { kind: 'found'; others: OtherReadings | undefined }
  | { kind: 'failed'; problem: Problem };

async function findOtherReadings(note: SpelledWord): Promise<Answer> {
  try {
    const search = await fetchHomographs(note);
    const parts = readingHintParts(note.partOfSpeech, search);
    const others = parts.length === 0 ? undefined : { word: note.word, parts };
    return { kind: 'found', others };
  } catch (error) {
    return { kind: 'failed', problem: describeError(error) };
  }
}

// Search answers are new objects each time, so a reading is known by what it says.
function idOf(reading: Homograph): string {
  return JSON.stringify(reading);
}

function idsIn(parts: readonly ReadingHintPart[]): string[] {
  return parts.flatMap(({ readings }) => readings.map(idOf));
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

  // The readings that the learner unchecked. One that leaves the list stays here in case it comes back, as
  // it does when the learner corrects the niqqud.
  let unchecked: ReadonlySet<string> = $state.raw(new Set());

  const text = $derived(draft.edits.readingHint ?? '');
  const others = $derived.by(() => (answer?.kind === 'found' ? answer.others : undefined));
  const checked = $derived.by(() => others && partsInReadingHint(text, others.parts));
  const isTheApps = $derived.by(() => checked !== undefined || text === written);
  const isBlank = $derived(text.trim() === '');
  const isDeclined = $derived(isNoReadingHint(text));
  // Whether a word that needs no hint had one when last looked up. Clearing the hint doesn't look the
  // word up again, so the section never goes away under the cursor.
  let isExtra = $state(untrack(() => !isBlank && !isDeclined));

  function rememberUnchecked() {
    if (others === undefined || checked === undefined) return;
    const left = others.parts.filter((part) => !checked.includes(part));
    unchecked = new Set([
      ...[...unchecked].filter((id) => !idsIn(checked).includes(id)),
      ...idsIn(left),
    ]);
  }

  // A part with a reading that is new to the list counts as checked.
  function stillChecked(parts: readonly ReadingHintPart[]): readonly ReadingHintPart[] {
    return parts.filter(({ readings }) =>
      readings.some((reading) => !unchecked.has(idOf(reading))),
    );
  }

  function take(next: Answer | undefined) {
    const follows = isTheApps;
    rememberUnchecked();
    answer = next;
    const hint = others && writeReadingHint(stillChecked(others.parts));
    written = follows ? (hint ?? '') : undefined;
    if (follows) {
      // Deleted rather than blank, so that a word emptied again counts as untouched.
      if (hint === undefined) delete draft.edits.readingHint;
      else draft.edits.readingHint = hint;
    }
    isExtra = others === undefined && !isBlank && !isDeclined;
    rememberUnchecked();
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

    /** The parts that the hint rules out, or `undefined` when the app didn't write the hint. */
    get checked(): readonly ReadingHintPart[] | undefined {
      return checked;
    },

    /** Rewrites the hint to rule out `part`, or to leave it out. */
    check(part: ReadingHintPart, isChecked: boolean) {
      if (others === undefined || checked === undefined) return;
      draft.edits.readingHint = writeReadingHint(
        others.parts.filter((each) => (each === part ? isChecked : checked.includes(each))),
      );
      rememberUnchecked();
    },

    /**
     * What the app would write in place of a hint that isn't its own. It leaves out what the learner
     * unchecked, unless that was everything.
     */
    get draft(): string | undefined {
      if (others === undefined) return undefined;
      const kept = stillChecked(others.parts);
      return writeReadingHint(kept.length === 0 ? others.parts : kept);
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
