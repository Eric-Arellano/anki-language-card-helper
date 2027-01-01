<script lang="ts">
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onDestroy, untrack } from 'svelte';
import { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import { blockerMessage, type SaveBlocker } from '#lib/save-messages.ts';
import type { DeckWords } from '../meanings/deck-words.svelte.ts';
import CardsInDeck from './CardsInDeck.svelte';
import ClaudeCheck from './ClaudeCheck.svelte';
import type { CardChoice } from './card-choice.svelte.ts';
import SaveBarButton from './SaveBarButton.svelte';
import SaveOutcome from './SaveOutcome.svelte';
import SaveReview from './SaveReview.svelte';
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
const hasFieldChanges = $derived(Object.keys(changes).length > 0);
const hasChanges = $derived(hasFieldChanges || cardChoice.hasChanges);
// Claude has nothing to check then, and a check costs money.
const onlyCardsChanged = $derived(cardChoice.hasChanges && !hasFieldChanges);
const checksWithClaude = $derived(claudeReady && !onlyCardsChanged);
const willChange = $derived([
  ...Object.keys(changes).map(fieldLabelNamed),
  ...[...cardChoice.turnedOn, ...cardChoice.turnedOff].map((cardType) => `${cardType} card`),
]);

const blocker = $derived.by((): SaveBlocker | undefined => {
  // The fields stay as Anki holds them, so nothing in them is missing that wasn't already.
  if (onlyCardsChanged && draftBlocker?.kind !== 'setupProblem') return undefined;
  const isUnchanged = heldNote !== undefined && !hasChanges;
  // With nothing to save, the learner isn't waiting for the lookup.
  if (isUnchanged && (draftBlocker === undefined || draftBlocker.kind === 'lookingUpReadings')) {
    return { kind: 'unchanged' };
  }
  return draftBlocker;
});
const blockerTitle = $derived(blocker && blockerMessage(blocker));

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

// Only for an edit, where it checks a note with nothing to save. A new word's check stops at the
// review anyway, where a fix can be checked again.
const checksOnly = $derived(claudeReady && partOfSpeech !== undefined && heldNote !== undefined);
// While Claude's answer shows and still holds, checking again would only show it again.
const isChecked = $derived(
  saving.status.kind === 'checked' && check.checking?.kind === 'checked' && !check.outdated,
);
// The tick only when Claude found nothing, since above a list of problems it would say that the word
// passed.
const checkedLabel = $derived(
  check.checking?.kind === 'checked' && check.checking.findings.length === 0
    ? '✓ Checked by Claude'
    : 'Checked by Claude',
);
// Whether the bar offers to ask Claude before a save. The review reuses an answer that still holds,
// so then a save costs nothing.
const offersCheck = $derived(claudeReady && !isChecked && !onlyCardsChanged);
const checkLabel = $derived(heldNote === undefined ? 'Check and add' : 'Check and save');
// The button that skips Claude's check, which says so only beside one that checks.
const skipCheckLabel = $derived.by(() => {
  if (!offersCheck) return heldNote === undefined ? 'Add' : 'Save';
  return heldNote === undefined ? 'Add without check' : 'Save without check';
});
// Until the learner changes the note they just added or saved, moving on is what's left to do.
const nextWordLeads = $derived(
  (saving.status.kind === 'added' || saving.status.kind === 'saved') && !hasChanges,
);
// An edit made after Claude's answer offers the bar's choices again, with checking leading, since
// the edit is usually a fix worth checking. Saving stays one click away for when the fix was
// Claude's own rewrite.
const reviewOutdated = $derived(saving.reviewOutdated);
// The labels from before the review while it is outdated, since the choice is the same one again.
const confirmLabel = $derived.by(() => {
  if (reviewOutdated) return skipCheckLabel;
  return heldNote === undefined ? 'Add to deck' : 'Save changes';
});

// The Cmd+Enter that `hasShortcut` puts on a button.
function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  if (saving.status.kind === 'reviewing') {
    if (reviewOutdated) saving.recheck({ thenConfirm: true });
    else saving.confirm();
  } else saving.review({ withClaude: checksWithClaude });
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
  if (!untrack(() => reviewOutdated)) element.focus();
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
      outdated={reviewOutdated}
    />
    {#if saving.status.withClaude && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {/if}
    {#if reviewOutdated}
      <SaveBarButton
        label={checkLabel}
        primary
        asksClaude
        hasShortcut
        onclick={() => saving.recheck({ thenConfirm: true })}
      />
    {/if}
    <!-- Focused, so the Cmd+Enter that opened this step is followed by a deliberate second one.
         A disabled button can't take focus, so it is focused once Claude answers. It stays
         mounted while the review is outdated, so an edit doesn't pull focus out of the field. -->
    <SaveBarButton
      label={confirmLabel}
      primary={!reviewOutdated}
      hasShortcut={!reviewOutdated}
      disabled={blocker !== undefined || (claudeIsChecking && !reviewOutdated)}
      title={claudeIsChecking && !reviewOutdated
        ? 'Waiting for Claude to finish checking.'
        : undefined}
      onmount={claudeIsChecking ? undefined : focusUnlessOutdated}
      onclick={reviewOutdated ? saving.confirmWithoutCheck : saving.confirm}
    />
    {#if reviewOutdated && checksOnly}
      <SaveBarButton
        label="Check only"
        asksClaude
        onclick={() => saving.recheck({ thenConfirm: false })}
      />
    {/if}
    <button type="button" onclick={saving.cancel}>Cancel</button>
  {:else}
    {#if heldNote !== undefined && saving.status.kind !== 'sending' && !nextWordLeads}
      <!-- The word in Anki, since `fields` is blank while a required input is. -->
      <CardsInDeck word={fromAnkiFields(heldNote.fields).word ?? ''} {cardChoice} />
    {/if}
    <!-- One button whether or not it checks, so it keeps its focus when Claude answers or turns off. -->
    <SaveBarButton
      label={offersCheck ? checkLabel : skipCheckLabel}
      primary={!nextWordLeads}
      asksClaude={offersCheck}
      hasShortcut
      disabled={!saving.canReview}
      title={blockerTitle}
      onclick={() => saving.review({ withClaude: checksWithClaude })}
    />
    {#if offersCheck}
      <button
        type="button"
        disabled={!saving.canReview}
        title={blockerTitle}
        onclick={() => saving.review({ withClaude: false })}
      >
        {skipCheckLabel}
      </button>
    {/if}
    {#if checksOnly}
      <SaveBarButton
        label={isChecked ? checkedLabel : 'Check only'}
        asksClaude={!isChecked}
        done={isChecked}
        disabled={saving.status.kind === 'sending'}
        onclick={saving.checkOnly}
      />
    {/if}
    {#if saving.status.kind === 'checked' && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {:else}
      <SaveOutcome
        {saving}
        {blocker}
        {willChange}
        {hasAddedWord}
        {nextWordLeads}
        {replacesDraft}
        {onnextcard}
      />
    {/if}
  {/if}
</section>
