<script lang="ts">
import type { NewFromClaude } from '@anki-hebrew/card/meanings/claudes-wording.ts';

let { from }: NewFromClaude = $props();
</script>

<p class="hint">
  <span class="chip claude-tag">{from.length > 0 ? 'Split by Claude' : 'Added by Claude'}</span>
  {#if from.length > 0}
    from
    {#each from as meaning, index (meaning)}
      {index > 0 ? 'and ' : ''}“<bdi class="break-words" lang="en">{meaning}</bdi>”
    {/each}
  {/if}
</p>
