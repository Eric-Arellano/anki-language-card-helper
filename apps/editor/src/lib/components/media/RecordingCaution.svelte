<script lang="ts">
import type { RecordingCaution } from '@anki-hebrew/card/checks/recording.ts';

let {
  caution,
  attached,
}: {
  caution: RecordingCaution;
  // Otherwise it is about recordings the learner may attach.
  attached: boolean;
} = $props();

const orList = new Intl.ListFormat('en', { type: 'disjunction' });
</script>

{#snippet eitherOf(words: string[])}
  {#each orList.formatToParts(words) as part, index (index)}
    {#if part.type === 'element'}
      <bdi lang="he">{part.value}</bdi>
    {:else}
      {part.value}
    {/if}
  {/each}
{/snippet}

<p class="hint">
  {#if caution.listenFor === undefined}
    {#if attached}
      Your recording could say {@render eitherOf(caution.others)}. Make sure it says the word you
      mean.
    {:else}
      A recording could say {@render eitherOf(caution.others)}. Attach one only if it says the word
      you mean.
    {/if}
  {:else if !attached}
    Attach a recording only if it says <bdi lang="he">{caution.listenFor}</bdi>, not
    {@render eitherOf(caution.others)}.
  {:else}
    Make sure your recording says <bdi lang="he">{caution.listenFor}</bdi>, not
    {@render eitherOf(caution.others)}.
  {/if}
</p>
