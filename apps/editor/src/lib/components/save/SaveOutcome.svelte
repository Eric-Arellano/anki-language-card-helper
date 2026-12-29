<script lang="ts">
import { untrack } from 'svelte';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import { blockerMessage, type SaveBlocker, STILL_NEEDED } from '#lib/save-messages.ts';
import { STUDYING_PAGE_URL } from '#lib/site.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import InputLink from '../ui/InputLink.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';
import StartNewWord from '../ui/StartNewWord.svelte';
import type { createSaving } from './saving.svelte.ts';

// What the save bar says outside a review: what came of a save, or else what the next one needs or
// will change.
let {
  saving,
  blocker,
  changes,
  hasAddedWord,
  nextWordLeads,
  replacesDraft,
  onnextcard,
}: {
  saving: ReturnType<typeof createSaving>;
  // Why the word can't be saved yet.
  blocker: SaveBlocker | undefined;
  // What a save would write over the note Anki holds, keyed by Anki field name. Empty for a new word.
  changes: Readonly<Record<string, string>>;
  // Whether the learner had added a word before this one.
  hasAddedWord: boolean;
  // Whether “Next word” is the bar's main button.
  nextWordLeads: boolean;
  // Whether moving on would lose something typed, so “Next word” asks first.
  replacesDraft: boolean;
  onnextcard?: () => void;
} = $props();

const changedNames = $derived(Object.keys(changes));

// Not after an edit made while Anki was saving, since the human is then typing in a field.
function focusUnlessEdited(element: HTMLElement) {
  if (!untrack(() => replacesDraft)) element.focus();
}
</script>

{#if saving.status.kind === 'added' || saving.status.kind === 'saved'}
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
{:else if changedNames.length > 0}
  <p class="text-taupe-400">Will change: {changedNames.map(fieldLabelNamed).join(', ')}</p>
{:else if saving.status.kind === 'idle'}
  <!-- A new word, since one that Anki holds with nothing changed has a blocker. -->
  <p>Ready to add.</p>
{/if}
