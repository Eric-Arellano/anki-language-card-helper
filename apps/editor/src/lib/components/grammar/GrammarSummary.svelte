<script lang="ts">
import type { GrammarFact } from '@anki-hebrew/card/grammar/summary.ts';

let { facts }: { facts: readonly GrammarFact[] } = $props();

const BLANKS = {
  blank: 'Not filled in',
  unchosen: 'Not chosen yet',
  declined: 'None',
};
</script>

<dl class="flex flex-wrap gap-x-9 gap-y-3">
  <!-- By place, since a preposition's forms can repeat a label. -->
  {#each facts as fact, index (index)}
    <div>
      <dt class="text-sm font-medium text-taupe-400">{fact.label}</dt>
      <!-- As tall as the Hebrew, so each row's text lines up. -->
      <dd class="leading-8">
        {#if fact.kind === 'hebrew'}
          <bdi lang="he" class="text-2xl">{fact.text}</bdi>
        {:else if fact.kind === 'english'}
          {fact.text}
        {:else}
          <span class={fact.kind === 'unchosen' ? 'text-amber-400' : 'text-taupe-400'}>
            {BLANKS[fact.kind]}
          </span>
        {/if}
      </dd>
    </div>
  {/each}
</dl>
