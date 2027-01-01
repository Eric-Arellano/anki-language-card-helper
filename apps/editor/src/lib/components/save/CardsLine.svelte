<script lang="ts">
import type { Snippet } from 'svelte';

// A word's cards as one line, with “Change” where the learner may choose between them.
let { children, onchange }: { children: Snippet; onchange: (() => void) | undefined } = $props();
</script>

<div class="flex basis-full items-center gap-3">
  <p>{@render children()}</p>
  {#if onchange !== undefined}
    <button type="button" class="text-sm" aria-label="Change cards" onclick={onchange}>
      Change
    </button>
  {/if}
</div>
