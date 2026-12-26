<script lang="ts">
import type { Snippet } from 'svelte';
import type { Problem } from '#lib/api/http.ts';
import CopyDetails from './CopyDetails.svelte';

let {
  lead,
  problem,
  children,
}: {
  // What couldn't be done, as a sentence that the problem follows.
  lead?: string;
  problem: Problem;
  // Shown after the message.
  children?: Snippet;
} = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
  <p role="alert" class="text-red-400">
    {lead === undefined ? problem.message : `${lead} ${problem.message}`}
  </p>
  {#if problem.details !== undefined}
    <CopyDetails details={problem.details} />
  {/if}
  {@render children?.()}
</div>
