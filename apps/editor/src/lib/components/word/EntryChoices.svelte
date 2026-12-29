<script lang="ts">
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import EntryHeadline from './EntryHeadline.svelte';

let {
  entries,
  onpick,
}: {
  // Each with the definition that tells the learner which word it is.
  entries: readonly { candidate: DictionaryCandidate; definition: string | undefined }[];
  onpick: (candidate: DictionaryCandidate) => void;
} = $props();
</script>

<ul class="grid gap-2 sm:grid-cols-2">
  {#each entries as { candidate, definition } (candidate.id)}
    <li class="grid">
      <button
        type="button"
        class="grid gap-1 rounded-lg px-4 py-2 text-start"
        onclick={() => onpick(candidate)}
      >
        <span class="flex flex-wrap items-baseline gap-x-3"> <EntryHeadline {candidate} /> </span>
        {#if definition !== undefined}
          <span class="line-clamp-2 text-sm">{definition}</span>
        {/if}
      </button>
    </li>
  {/each}
</ul>
