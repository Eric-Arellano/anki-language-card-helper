<script lang="ts">
import { cardsAddedBy, type OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { fieldLabelNamed, fromAnkiFields, type PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { NoteToSave } from '@anki-hebrew/card/to-note.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onDestroy, untrack } from 'svelte';
import { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import { addNote, type LoadedNote, saveNote } from '#lib/api/anki.ts';
import { AddonError } from '#lib/api/http.ts';
import { storeAttachments } from '#lib/media/store-attachments.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { blockerMessage, type SaveBlocker, STILL_NEEDED } from '#lib/save-messages.ts';
import { shortcutKeys } from '#lib/shortcut.ts';
import { STUDYING_PAGE_URL } from '#lib/site.ts';
import ClaudeCost from '../ui/ClaudeCost.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import InputLink from '../ui/InputLink.svelte';
import StartNewWord from '../ui/StartNewWord.svelte';
import ClaudeCheck from './ClaudeCheck.svelte';
import SaveReview from './SaveReview.svelte';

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
  // The word as it is now. An edit replaces it and never changes it, so a save reads it once, as it
  // starts.
  word: NoteToSave & { draft: CardDraft };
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

type Saving =
  | { kind: 'idle' }
  | { kind: 'reviewing'; withClaude: boolean }
  // A check the human asked for outside a review, which saves nothing.
  | { kind: 'checked' }
  | { kind: 'sending' }
  | { kind: 'added' }
  | { kind: 'saved' }
  | { kind: 'duplicate'; message: string }
  | { kind: 'stale'; message: string }
  // `lead` says what couldn't be done.
  | { kind: 'failed'; lead: string; problem: Problem };

let saving: Saving = $state.raw({ kind: 'idle' });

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

// Only for an edit, where it checks a note with nothing to save. A new word's check stops at the
// review anyway, where a fix can be checked again.
const checksOnly = $derived(claudeReady && partOfSpeech !== undefined && heldNote !== undefined);
const checkLabel = $derived(heldNote === undefined ? 'Check and add' : 'Check and save');
// The button that skips Claude's check, which says so only beside one that checks.
const skipCheckLabel = $derived.by(() => {
  if (!claudeReady) return heldNote === undefined ? 'Add' : 'Save';
  return heldNote === undefined ? 'Add without check' : 'Save without check';
});
// In a closure, since at the top level TypeScript narrows `saving` to its initial value.
const cannotReview = $derived.by(() => blocker !== undefined || saving.kind === 'sending');
// Until the human changes the note they just added or saved, moving on is what's left to do.
const nextWordLeads = $derived.by(
  () => (saving.kind === 'added' || saving.kind === 'saved') && !hasChanges,
);
// An edit made after Claude's answer offers the bar's choices again, with checking leading, since
// the edit is usually a fix worth checking. Saving stays one click away for when the fix was
// Claude's own rewrite.
const reviewOutdated = $derived.by(
  () => saving.kind === 'reviewing' && saving.withClaude && check.outdated,
);
// The labels from before the review while it is outdated, since the choice is the same one again.
const confirmLabel = $derived.by(() => {
  if (reviewOutdated) return skipCheckLabel;
  return heldNote === undefined ? 'Add to deck' : 'Save changes';
});

// Every add and save is reviewed, so a save shows what it will change, and Claude checks the note
// unless the human skips it. The part of speech is a required input, so a note without a blocker
// always has a check.
function review({ withClaude }: { withClaude: boolean }) {
  if (cannotReview) return;
  if (withClaude) check.ask();
  else check.abandon();
  saving = { kind: 'reviewing', withClaude };
}

// Even when nothing differs from Anki, so a finished note can be checked.
function checkNow() {
  if (saving.kind === 'sending') return;
  saving = { kind: 'checked' };
  check.ask();
}

// Within a review, so fixing what Claude found and checking the fix doesn't start the review over.
async function recheck({ thenConfirm }: { thenConfirm: boolean }) {
  await check.ask();
  // The human has seen the review already, so a clean answer needs no second look. Anything Claude
  // finds, a failed check, or an edit made while Claude was checking holds the save.
  if (!thenConfirm || saving.kind !== 'reviewing' || check.outdated) return;
  if (check.checking?.kind === 'checked' && check.checking.findings.length === 0) confirm();
}

function confirmWithoutCheck() {
  check.abandon();
  confirm();
}

// Only once Claude has answered, so its findings are seen before the note is saved. A failed
// check doesn't hold the save, since the check only advises.
function confirm() {
  if (claudeIsChecking) return;
  if (heldNote === undefined) add({ allowDuplicate: false });
  else save();
}

function isConflict(error: unknown): boolean {
  return error instanceof AddonError && error.status === 409;
}

// Attachments are stored here rather than on attach, so an abandoned draft leaves nothing in Anki.
// Once added, `heldNote` is the new note, so the next save updates it rather than adding another.
async function add({ allowDuplicate }: { allowDuplicate: boolean }) {
  if (heldNote !== undefined || blocker !== undefined) return;
  const { draft, attachments, fieldsWith } = word;
  const suspend = cardTypesToSuspend;
  saving = { kind: 'sending' };
  try {
    const storedAs = await storeAttachments(attachments);
    onsaved?.(await addNote(fieldsWith(storedAs), { allowDuplicate, suspend }), draft);
    saving = { kind: 'added' };
  } catch (error) {
    const problem = describeError(error);
    saving = isConflict(error)
      ? { kind: 'duplicate', message: problem.message }
      : { kind: 'failed', lead: "Anki couldn't add this word.", problem };
  }
}

async function save() {
  if (heldNote === undefined || blocker !== undefined) return;
  const note = heldNote;
  const { draft, attachments, fieldsWith } = word;
  const suspend = cardTypesToSuspend;
  saving = { kind: 'sending' };
  try {
    const storedAs = await storeAttachments(attachments);
    const changed = changedFields(note.fields, fieldsWith(storedAs));
    onsaved?.(await saveNote(note, changed, { suspend }), draft);
    saving = { kind: 'saved' };
  } catch (error) {
    const problem = describeError(error);
    saving = isConflict(error)
      ? { kind: 'stale', message: problem.message }
      : { kind: 'failed', lead: "Anki couldn't save your changes.", problem };
  }
}

async function loadAgain() {
  try {
    await onloadagain?.();
  } catch (error) {
    saving = {
      kind: 'failed',
      lead: "The card helper couldn't load this word again.",
      problem: describeError(error),
    };
  }
}

// The keys `onkeydown` answers, for the button they press.
const SHORTCUT = 'Meta+Enter Control+Enter';
const shortcutLabel = shortcutKeys('Enter', navigator.userAgent);

function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  if (saving.kind === 'reviewing') {
    if (reviewOutdated) recheck({ thenConfirm: true });
    else confirm();
  } else review({ withClaude: claudeReady });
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
  {#if saving.kind === 'reviewing'}
    <SaveReview
      {heldNote}
      {makesDeck}
      {fields}
      {cardsToStudy}
      {changes}
      outdated={reviewOutdated}
    />
    {#if saving.withClaude && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {/if}
    {#if reviewOutdated}
      <button
        type="button"
        class="button-primary"
        aria-describedby={recheckCostId}
        aria-keyshortcuts={SHORTCUT}
        onclick={() => recheck({ thenConfirm: true })}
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
      onclick={reviewOutdated ? confirmWithoutCheck : confirm}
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
        onclick={() => recheck({ thenConfirm: false })}
      >
        Check only
        <ClaudeCost id={recheckOnlyCostId} />
      </button>
    {/if}
    <button
      type="button"
      onclick={() => {
        check.abandon();
        saving = { kind: 'idle' };
      }}
    >
      Cancel
    </button>
  {:else}
    <button
      type="button"
      class={nextWordLeads ? undefined : 'button-primary'}
      disabled={cannotReview}
      title={blockerTitle}
      aria-describedby={claudeReady ? checkCostId : undefined}
      aria-keyshortcuts={SHORTCUT}
      onclick={() => review({ withClaude: claudeReady })}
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
        disabled={cannotReview}
        title={blockerTitle}
        onclick={() => review({ withClaude: false })}
      >
        {skipCheckLabel}
      </button>
    {/if}
    {#if checksOnly}
      <button
        type="button"
        disabled={saving.kind === 'sending'}
        aria-describedby={checkOnlyCostId}
        onclick={checkNow}
      >
        Check only
        <ClaudeCost id={checkOnlyCostId} />
      </button>
    {/if}
    {#if saving.kind === 'checked' && check.checking !== undefined}
      <ClaudeCheck checking={check.checking} outdated={check.outdated} />
    {:else if saving.kind === 'added' || saving.kind === 'saved'}
      <p>{saving.kind === 'added' ? 'Added to the deck.' : 'Saved to Anki.'}</p>
      <!-- Focused, so Enter is all the next word takes. -->
      <StartNewWord
        label="Next word"
        class={nextWordLeads ? 'button-primary' : undefined}
        {replacesDraft}
        onmount={focusUnlessEdited}
        onstart={onnextcard}
      />
      {#if saving.kind === 'added' && !hasAddedWord}
        <p class="basis-full">
          Ready to study?
          <a class="link" href={STUDYING_PAGE_URL} target="_blank" rel="noreferrer"
            >See how to study your deck</a
          >.
        </p>
      {/if}
    {:else if saving.kind === 'duplicate'}
      <!-- Not focused, so adding a second note with the same Hebrew always takes a click. -->
      <p role="alert" class="text-red-400">
        {saving.message}
        If yours is a different word with the same spelling, click “Add anyway”.
      </p>
      <button type="button" onclick={() => add({ allowDuplicate: true })}>Add anyway</button>
    {:else if saving.kind === 'stale'}
      <p role="alert" class="text-red-400">
        {saving.message}
        Click “Load again” to see Anki's version. Loading replaces your changes here.
      </p>
      <button type="button" onclick={loadAgain}>Load again</button>
    {:else if saving.kind === 'failed'}
      <ErrorMessage lead={saving.lead} problem={saving.problem} />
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
    {:else if heldNote === undefined && saving.kind === 'idle'}
      <p>Ready to add. Everything else is optional.</p>
    {/if}
  {/if}
</section>
