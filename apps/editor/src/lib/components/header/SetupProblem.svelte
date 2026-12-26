<script lang="ts">
import type { Problem } from '#lib/problem.ts';
import CopyDetails from '../ui/CopyDetails.svelte';

let { problem, onrecheck }: { problem: Problem; onrecheck: () => void } = $props();
</script>

<!-- The buttons wrap under the message in a narrow window, rather than squeezing it. -->
<div
  class="flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-red-950/60 px-4 py-2"
>
  <p role="alert" class="min-w-64 flex-1">{problem.message}</p>
  <!-- `contents`, so details shown in place of Copy details take a line of the box's own. -->
  <div class="contents">
    {#if problem.details !== undefined}
      <CopyDetails details={problem.details} />
    {/if}
    <button type="button" class="text-sm" onclick={onrecheck}>Check again</button>
  </div>
</div>
