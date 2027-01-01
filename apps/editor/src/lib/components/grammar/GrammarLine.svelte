<script lang="ts">
import type { GrammarLinePart } from '@anki-hebrew/card/grammar/line.ts';

let { parts }: { parts: readonly GrammarLinePart[] } = $props();
</script>

<p class="flex flex-wrap items-baseline gap-x-2">
  {#each parts as part, index (index)}
    <!-- Each part keeps its Hebrew and the dot after it when the line wraps. -->
    <span class="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span class={{ 'text-taupe-400': part.kind === 'blank' }}>{part.text}</span>
      {#if part.kind === 'filled' && part.hebrew !== undefined}
        <bdi lang="he" class="text-2xl">{part.hebrew}</bdi>
      {/if}
      {#if index < parts.length - 1}
        <span class="text-taupe-400">·</span>
      {/if}
    </span>
  {/each}
</p>
