<script lang="ts">
import { cardsAddedBy, type OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { fromAnkiFields, type PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onDestroy, untrack } from 'svelte';
import { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import { blockerMessage, type SaveBlocker, STILL_NEEDED } from '#lib/save-messages.ts';
import { shortcutKeys } from '#lib/shortcut.ts';
import { STUDYING_PAGE_URL } from '#lib/site.ts';
import ClaudeCost from '../ui/ClaudeCost.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import InputLink from '../ui/InputLink.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';
import StartNewWord from '../ui/StartNewWord.svelte';
import ClaudeCheck from './ClaudeCheck.svelte';
import SaveReview from './SaveReview.svelte';
import { createSaving, type WordToSave } from './saving.svelte.ts';

let {
  word,
  replacesDraft,
  onnextcard,
  heldNote,
  cardTypesOff,
  makesDeck,
  hasAddedWord,
  onsaved,
  onloadagain,
  claudeReady,
  onclaudeoff,
  draftBlocker,
  partOfSpeech,
}: {
  // The word as it is now.
  word: WordToSave;
  // Whether moving on would lose something typed, so “Next word” asks first.
  replacesDraft: boolean;
  // Called when the human moves on. Nothing clears by itself after a save, because they may still
  // fix something and save again.
  onnextcard?: () => void;
  // The note being edited, as Anki last answered with it, or `undefined` for a new note.
  heldNote: LoadedNote | undefined;
  // Which the learner turned off for new words.
  cardTypesOff: readonly OptionalCardType[];
  // Whether adding the word also makes the deck.
  makesDeck: boolean;
  // Whether the learner had added a word before this one.
  hasAddedWord: boolean;
  // The note as Anki holds it after it is added or saved, which the next save builds on, and the
  // draft it was saved from, which the learner may have edited since.
  onsaved?: (note: LoadedNote, draft: CardDraft) => void;
  // Replaces the draft with the note as Anki now holds it.
  onloadagain?: () => Promise<void>;
  // Without Claude, the bar offers no check, so its buttons don't mention one.
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // Why the draft can't be saved yet, whatever Anki already holds of it.
  draftBlocker: SaveBlocker | undefined;
  partOfSpeech: PartOfSpeech | undefined;
} = $props();

const id = $props.id();
const checkCostId = `${id}-check-cost`;
const checkOnlyCostId = `${id}-check-only-cost`;
const recheckCostId = `${id}-recheck-cost`;
const recheckOnlyCostId = `${id}-recheck-only-cost`;

// Before storing, a new file goes by the name requested, which is all the review shows of it.
const unstored = $derived(new Map(word.attachments.map(({ filename }) => [filename, filename])));
const changes = $derived(
  heldNote === undefined ? {} : changedFields(heldNote.fields, word.fieldsWith(unstored)),
);
const fields = $derived(fromAnkiFields(word.fieldsWith(unstored)));
const cardsMade = $derived(cardsAddedBy(fromAnkiFields(heldNote?.fields ?? {}), fields));
const cardsToStudy = $derived(
  cardsMade.filter((card) => !cardTypesOff.some((cardType) => cardType === card)),
);
const cardTypesToSuspend = $derived(
  cardTypesOff.filter((cardType) => cardsMade.includes(cardType)),
);
const hasChanges = $derived(Object.keys(changes).length > 0);

const blocker = $derived.by((): SaveBlocker | undefined => {
  if (draftBlocker !== undefined) return draftBlocker;
  return heldNote !== undefined && !hasChanges ? { kind: 'unchanged' } : undefined;
});
const blockerTitle = $derived(blocker && blockerMessage(blocker));

const check = createNoteCheck({
  note: () => (partOfSpeech === undefined ? undefined : { partOfSpeech, fields }),
  onclaudeoff: (access) => onclaudeoff?.(access),
});
const claudeIsChecking = $derived(check.checking?.kind === 'checking');
onDestroy(check.abandon);

const saving = createSaving({
  word: () => word,
  heldNote: () => heldNote,
  cardTypesToSuspend: () => cardTypesToSuspend,
  isBlocked: () => blocker !== undefined,
  check,
  onsaved: (note, draft) => onsaved?.(note, draft),
  onloadagain: async () => onloadagain?.(),
});

// Only for an edit, where it checks a note with nothing to save. A new word's check stops at the
// review anyway, where a fix can be checked again.
const checksOnly = $derived(claudeReady && partOfSpeech !== undefined && heldNote !== undefined);
const checkLabel = $derived(heldNote === undefined ? 'Check and add' : 'Check and save');
// The button that skips Claude's check, which says so only beside one that checks.
const skipCheckLabel = $derived.by(() => {
  if (!claudeReady) return heldNote === undefined ? 'Add' : 'Save';
  return heldNote === undefined ? 'Add without check' : 'Save without check';
});
// Until the human changes the note they just added or saved, moving on is what's left to do.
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

// The keys `onkeydown` answers, for the button they press.
const SHORTCUT = 'Meta+Enter Control+Enter';
const shortcutLabel = shortcutKeys('Enter', navigator.userAgent);

function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  if (saving.status.kind === 'reviewing') {
    if (reviewOutdated) saving.recheck({ thenConfirm: true });
    else saving.confirm();
  } else saving.review({ withClaude: claudeReady });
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

// Not once the note is outdated, since the human is then editing a field. Untracked, so undoing an
// edit doesn't pull focus out of that field either.
function focusUnlessOutdated(element: HTMLElement) {
  if (!untrack(() => reviewOutdated)) element.focus();
}

// Not after an edit made while Anki was saving, since the human is then typing in a field.
function focusUnlessEdited(element: HTMLElement) {
  if (!untrack(() => replacesDraft)) element.focus();
}
</script>

<svelte:window {onkeydown} />

<!-- Inside the button that Cmd+Enter presses. It stays out of the button's name, as the cost
     does, and `aria-keyshortcuts` names the keys instead. -->
{#snippet shortcut()}
  <kbd aria-hidden="true" class="border-white/30 bg-transparent text-xs text-white/80">
    {shortcutLabel}
  </kbd>
{/snippet}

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
      {cardsToStudy}
      {changes}
      outdated={reviewOutdated}
    />
    {#if saving.status.withClaude && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {/if}
    {#if reviewOutdated}
      <button
        type="button"
        class="button-primary"
        aria-describedby={recheckCostId}
        aria-keyshortcuts={SHORTCUT}
        onclick={() => saving.recheck({ thenConfirm: true })}
      >
        {checkLabel}
        <ClaudeCost id={recheckCostId} />
        {@render shortcut()}
      </button>
    {/if}
    <!-- Focused, so the Cmd+Enter that opened this step is followed by a deliberate second one.
         A disabled button can't take focus, so it is focused once Claude answers. It stays
         mounted while the review is outdated, so an edit doesn't pull focus out of the field. -->
    <button
      type="button"
      class={reviewOutdated ? undefined : 'button-primary'}
      disabled={blocker !== undefined || (claudeIsChecking && !reviewOutdated)}
      title={claudeIsChecking && !reviewOutdated
        ? 'Waiting for Claude to finish checking.'
        : undefined}
      aria-keyshortcuts={reviewOutdated ? undefined : SHORTCUT}
      {@attach claudeIsChecking ? undefined : focusUnlessOutdated}
      onclick={reviewOutdated ? saving.confirmWithoutCheck : saving.confirm}
    >
      {confirmLabel}
      {#if !reviewOutdated}
        {@render shortcut()}
      {/if}
    </button>
    {#if reviewOutdated && checksOnly}
      <button
        type="button"
        aria-describedby={recheckOnlyCostId}
        onclick={() => saving.recheck({ thenConfirm: false })}
      >
        Check only
        <ClaudeCost id={recheckOnlyCostId} />
      </button>
    {/if}
    <button type="button" onclick={saving.cancel}>Cancel</button>
  {:else}
    <button
      type="button"
      class={nextWordLeads ? undefined : 'button-primary'}
      disabled={!saving.canReview}
      title={blockerTitle}
      aria-describedby={claudeReady ? checkCostId : undefined}
      aria-keyshortcuts={SHORTCUT}
      onclick={() => saving.review({ withClaude: claudeReady })}
    >
      {claudeReady ? checkLabel : skipCheckLabel}
      {#if claudeReady}
        <ClaudeCost id={checkCostId} />
      {/if}
      {@render shortcut()}
    </button>
    {#if claudeReady}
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
      <button
        type="button"
        disabled={saving.status.kind === 'sending'}
        aria-describedby={checkOnlyCostId}
        onclick={saving.checkOnly}
      >
        Check only
        <ClaudeCost id={checkOnlyCostId} />
      </button>
    {/if}
    {#if saving.status.kind === 'checked' && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {:else if saving.status.kind === 'added' || saving.status.kind === 'saved'}
      <p>{saving.status.kind === 'added' ? 'Added to the deck.' : 'Saved to Anki.'}</p>
      <!-- Focused, so Enter is all the next word takes. -->
      <StartNewWord
        label="Next word"
        class={nextWordLeads ? 'button-primary' : undefined}
        {replacesDraft}
        onmount={focusUnlessEdited}
        onstart={onnextcard}
      />
      {#if saving.status.kind === 'added' && !hasAddedWord}
        <p class="basis-full">
          Ready to study?
          <NewTabLink class="link" href={STUDYING_PAGE_URL}>See how to study your deck</NewTabLink>.
        </p>
      {/if}
    {:else if saving.status.kind === 'duplicate'}
      <!-- Not focused, so adding a second note with the same Hebrew always takes a click. -->
      <p role="alert" class="text-red-400">
        {saving.status.message}
        If yours is a different word with the same spelling, click “Add anyway”.
      </p>
      <button type="button" onclick={saving.addAnyway}>Add anyway</button>
    {:else if saving.status.kind === 'stale'}
      <p role="alert" class="text-red-400">
        {saving.status.message}
        Click “Load again” to see Anki's version. Loading replaces your changes here.
      </p>
      <button type="button" onclick={saving.loadAgain}>Load again</button>
    {:else if saving.status.kind === 'failed'}
      <ErrorMessage lead={saving.status.lead} problem={saving.status.problem} />
    {:else if blocker?.kind === 'needed'}
      <p class="text-taupe-400">
        {STILL_NEEDED}
        {#each blocker.inputs as { input, name }, index (input)}
          {index === 0 ? '' : ', '}<InputLink {input} {name} />
        {/each}
      </p>
    {:else if blocker !== undefined}
      <p class="text-taupe-400">{blockerMessage(blocker)}</p>
    {:else if heldNote !== undefined && hasChanges}
      <p class="text-taupe-400">
        Will change: {Object.keys(changes).map(fieldLabelNamed).join(', ')}
      </p>
    {:else if heldNote === undefined && saving.status.kind === 'idle'}
      <p>Ready to add.</p>
    {/if}
  {/if}
</section>
