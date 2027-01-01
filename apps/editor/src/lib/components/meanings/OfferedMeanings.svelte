<script lang="ts">
import { newFromClaude } from '@anki-hebrew/card/meanings/claudes-wording.ts';
import {
  englishOrOffered,
  type MeaningLine,
  type OfferedLine,
  prepositionLabel,
} from '@anki-hebrew/card/meanings/line.ts';
import NewFromClaude from './NewFromClaude.svelte';

let {
  offers,
  meanings,
  showsPrepositions,
  list = $bindable(),
  onadd,
}: {
  // The meanings that Wiktionary or Claude offers and the card doesn't teach.
  offers: readonly OfferedLine[];
  // Every line, on the card or not, which says where each offer came from.
  meanings: readonly MeaningLine[];
  showsPrepositions: boolean;
  list?: HTMLUListElement;
  onadd: (line: OfferedLine) => void;
} = $props();

const id = $props.id();
</script>

<section aria-labelledby="{id}-title" class="mt-1 space-y-3 border-t border-taupe-700 pt-4">
  <h3 id="{id}-title">Not on your card</h3>
  <ul class="grid grid-cols-1 gap-2" bind:this={list}>
    {#each offers as line (line.key)}
      {@const origin = newFromClaude(meanings, line)}
      {@const english = englishOrOffered(line)}
      <li class="flex items-start gap-3">
        <button
          type="button"
          class="shrink-0 px-2 py-0.5 text-sm"
          aria-label="Add meaning: {english}"
          onclick={() => onadd(line)}
        >
          + Add
        </button>
        <div class="min-w-0 space-y-1">
          <p class="break-words" lang="en">
            {english}
            {#if showsPrepositions && line.preposition !== undefined && line.preposition !== 'none'}
              <bdi lang="he" class="chip px-2 py-0 text-lg"
                >{prepositionLabel(line.preposition)}</bdi
              >
            {/if}
          </p>
          {#if origin !== undefined}
            <NewFromClaude from={origin.from} />
          {/if}
        </div>
      </li>
    {/each}
  </ul>
</section>
