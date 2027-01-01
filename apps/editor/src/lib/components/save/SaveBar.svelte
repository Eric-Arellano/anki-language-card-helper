<script lang="ts">
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onDestroy, untrack } from 'svelte';
import { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import type { LinkedInput } from '#lib/input-ids.ts';
import { blockerMessage, type SaveBlocker } from '#lib/save-messages.ts';
import type { DeckWords } from '../meanings/deck-words.svelte.ts';
import CardsInDeck from './CardsInDeck.svelte';
import ClaudeCheck from './ClaudeCheck.svelte';
import type { CardChoice } from './card-choice.svelte.ts';
import SaveBarButton from './SaveBarButton.svelte';
import SaveOutcome from './SaveOutcome.svelte';
import SaveReview from './SaveReview.svelte';
import { type SaveBarAction, saveBarButtons } from './save-bar-buttons.ts';
import { createSaving, fieldsToReview, type WordToSave } from './saving.svelte.ts';

let {
  word,
  deckWords,
  replacesDraft,
  onnextcard,
  heldNote,
  cardChoice,
  makesDeck,
  hasAddedWord,
  onsaved,
  onloadagain,
  onlink,
  claudeReady,
  onclaudeoff,
  draftBlocker,
}: {
  // The word as it is now.
  word: WordToSave;
  // The deck's other words for its English, which its cards name and which name it back.
  deckWords: DeckWords;
  // Whether moving on would lose something typed, so “Next word” asks first.
  replacesDraft: boolean;
  // Called when the learner moves on. Nothing clears by itself after a save, because they may still
  // fix something and save again.
  onnextcard: () => void;
  // The note being edited, as Anki last answered with it, or `undefined` for a new note.
  heldNote: LoadedNote | undefined;
  cardChoice: CardChoice;
  // Whether adding the word also makes the deck.
  makesDeck: boolean;
  // Whether the learner had added a word before this one.
  hasAddedWord: boolean;
  // The note as Anki holds it after it is added or saved, which the next save builds on, and the
  // draft it was saved from, which the learner may have edited since.
  onsaved: (note: LoadedNote, draft: CardDraft) => void;
  // Replaces the draft with the note as Anki now holds it.
  onloadagain: () => Promise<void>;
  // Called before the page moves to an input that the bar names.
  onlink: (input: LinkedInput) => void;
  // Without Claude, the bar offers no check, so its buttons don't mention one.
  claudeReady: boolean;
  onclaudeoff: (access: ClaudeAccess) => void;
  // Why the draft can't be saved yet, whatever Anki already holds of it.
  draftBlocker: SaveBlocker | undefined;
} = $props();

const partOfSpeech = $derived(word.draft.inputs.partOfSpeech);

const changes = $derived(
  heldNote === undefined
    ? {}
    : changedFields(heldNote.fields, fieldsToReview(word, deckWords.naming.names)),
);
// Without the deck's other words, since Claude checks only what the learner can change. A search that
// answers late would also make Claude's answer outdated, and each check costs money.
const fields = $derived(fromAnkiFields(fieldsToReview(word)));
const changed = $derived.by(() => {
  if (Object.keys(changes).length > 0) return 'fields';
  return cardChoice.hasChanges ? 'onlyCards' : 'nothing';
});
const willChange = $derived([
  ...Object.keys(changes).map(fieldLabelNamed),
  ...[...cardChoice.turnedOn, ...cardChoice.turnedOff].map((cardType) => `${cardType} card`),
]);

const blocker = $derived.by((): SaveBlocker | undefined => {
  // The fields stay as Anki holds them, so nothing in them is missing that wasn't already.
  if (changed === 'onlyCards' && draftBlocker?.kind !== 'setupProblem') return undefined;
  const isUnchanged = heldNote !== undefined && changed === 'nothing';
  // With nothing to save, the learner isn't waiting for the lookup.
  if (isUnchanged && (draftBlocker === undefined || draftBlocker.kind === 'lookingUpReadings')) {
    return { kind: 'unchanged' };
  }
  return draftBlocker;
});

const check = createNoteCheck({
  note: () => (partOfSpeech === undefined ? undefined : { partOfSpeech, fields }),
  onclaudeoff: (access) => onclaudeoff(access),
});
const claudeIsChecking = $derived(check.checking?.kind === 'checking');
onDestroy(check.abandon);

const saving = createSaving({
  word: () => word,
  deckWords: () => deckWords,
  heldNote: () => heldNote,
  cardTypesToSuspend: () => cardChoice.cardTypesToSuspend,
  cardTypesToUnsuspend: () => cardChoice.turnedOn,
  isBlocked: () => blocker !== undefined,
  claudeReady: () => claudeReady,
  check,
  onsaved: (note, draft) => onsaved(note, draft),
  onloadagain: () => onloadagain(),
});

const buttons = $derived(
  saveBarButtons({
    isNew: heldNote === undefined,
    claudeReady,
    hasPartOfSpeech: partOfSpeech !== undefined,
    changed,
    saving,
    check,
    blockedBecause: blocker && blockerMessage(blocker),
  }),
);
const nextWordLeads = $derived(!buttons.some(({ primary }) => primary));

const ACTIONS: Record<SaveBarAction, () => void> = {
  review: () => saving.review({ withClaude: false }),
  reviewWithCheck: () => saving.review({ withClaude: true }),
  checkOnly: saving.checkOnly,
  recheck: () => saving.recheck({ thenConfirm: false }),
  recheckThenConfirm: () => saving.recheck({ thenConfirm: true }),
  confirm: saving.confirm,
  confirmWithoutCheck: saving.confirmWithoutCheck,
  cancel: saving.cancel,
};

// The Cmd+Enter that `hasShortcut` puts on a button.
function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  const button = buttons.find(({ hasShortcut }) => hasShortcut);
  if (button !== undefined && !button.disabled) ACTIONS[button.action]();
}

// The bar sticks over the window's bottom edge, and in a review it can fill most of a narrow
// window. As the page's scroll padding, its height keeps whatever scrolls into view above it: a
// field a link here jumps to, or one Tab reaches.
let height = $state(0);
$effect(() => {
  document.documentElement.style.scrollPaddingBottom = `${height}px`;
  return () => {
    document.documentElement.style.scrollPaddingBottom = '';
  };
});

// Not once the note is outdated, since the learner is then editing a field. Untracked, so undoing
// an edit doesn't pull focus out of that field either.
function focusUnlessOutdated(element: HTMLElement) {
  if (!untrack(() => saving.reviewOutdated)) element.focus();
}
</script>

<svelte:window {onkeydown} />

<section
  bind:offsetHeight={height}
  aria-label="Save"
  class="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-t-xl border border-b-0 border-taupe-700 border-t-2 border-t-sky-500 bg-taupe-900 p-4 shadow-[0_-8px_24px_-6px_rgb(0_0_0/0.2)]"
>
  {#if saving.status.kind === 'reviewing'}
    <SaveReview
      {heldNote}
      {makesDeck}
      {fields}
      {cardChoice}
      {changes}
      otherNoteChanges={deckWords.naming.otherNoteChanges}
      reopenedBecause={saving.status.reopenedBecause}
      outdated={saving.reviewOutdated}
    />
    {#if saving.status.withClaude && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} {onlink} />
    {/if}
  {:else if heldNote !== undefined && saving.status.kind !== 'sending' && !nextWordLeads}
    <!-- The word in Anki, since `fields` is blank while a required input is. -->
    <CardsInDeck word={fromAnkiFields(heldNote.fields).word ?? ''} {cardChoice} />
  {/if}
  {#each buttons as { id, action, ...button } (id)}
    <!-- The confirming button is focused, so the Cmd+Enter that opened the review is followed by a
         deliberate second one. A disabled button can't take focus, so it waits for Claude's answer. -->
    <SaveBarButton
      {...button}
      onmount={id === 'confirm' && !claudeIsChecking ? focusUnlessOutdated : undefined}
      onclick={ACTIONS[action]}
    />
  {/each}
  {#if saving.status.kind === 'checked' && check.checking !== undefined}
    <ClaudeCheck checking={check.checking} outdated={check.outdated} {onlink} />
  {:else if saving.status.kind !== 'reviewing'}
    <SaveOutcome
      {saving}
      {blocker}
      {onlink}
      {willChange}
      {hasAddedWord}
      {nextWordLeads}
      {replacesDraft}
      {onnextcard}
    />
  {/if}
</section>
