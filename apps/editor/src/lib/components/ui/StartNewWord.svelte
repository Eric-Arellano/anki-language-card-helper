<script lang="ts">
import type { Attachment } from 'svelte/attachments';
import ConfirmReplace from './ConfirmReplace.svelte';

// The button that leaves this word for a new one, which asks first when that would lose something.
let {
  label,
  class: className,
  replacesDraft,
  onmount,
  onstart,
}: {
  label: string;
  class?: string;
  // Whether starting over would lose something typed.
  replacesDraft: boolean;
  onmount?: Attachment<HTMLButtonElement>;
  onstart?: () => void;
} = $props();

// Starts again whenever `replacesDraft` changes. A save leaves nothing to ask about, and typing after
// it must not bring the question back.
let confirming = $derived.by((): boolean => {
  void replacesDraft;
  return false;
});

function askToStart() {
  if (replacesDraft) confirming = true;
  else onstart?.();
}
</script>

{#if confirming}
  <ConfirmReplace
    confirmLabel="Replace and start"
    onconfirm={onstart}
    oncancel={() => (confirming = false)}
  >
    {#snippet action()}
      Starting a new word
    {/snippet}
  </ConfirmReplace>
{:else}
  <button type="button" class={className} {@attach onmount} onclick={askToStart}>{label}</button>
{/if}
