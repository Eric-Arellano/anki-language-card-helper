<script lang="ts">
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import { describeError } from '#lib/problem.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';

let {
  word,
  search,
  hintBlank,
}: {
  // Without niqqud.
  word: string;
  // `undefined` before there is a word, and the promise's `undefined` while typing goes on.
  search: Promise<Homograph[] | undefined> | undefined;
  hintBlank: boolean;
} = $props();
</script>

<!-- Present from the start, so a screen reader announces what arrives in it. -->
<div aria-live="polite">
  {#if search !== undefined}
    {#await search then homographs}
      {#if homographs !== undefined && homographs.length > 0}
        <div class={['hint', hintBlank && 'text-amber-400']}>
          <p>
            {#if hintBlank}
              Write a hint, because <bdi lang="he" class="font-hebrew text-base">{word}</bdi> could
              also be read as:
            {:else}
              Make sure your hint doesn't also fit:
            {/if}
          </p>
          <ul class="list-disc ps-5">
            {#each homographs as { pointed, tense, definitions }, index (index)}
              <!-- Larger than the text, since only the niqqud tells these words apart. -->
              <li>
                <bdi lang="he" class="font-hebrew text-xl">{pointed}</bdi>,
                {#if tense !== undefined}
                  the {tense} tense of
                {/if}
                <!-- The first only, as Wiktionary's entries show when picking one. -->
                “{definitions[0]}”
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    {:catch error}
      <ErrorMessage
        lead="The card helper couldn't look up what else this word could be without niqqud."
        problem={describeError(error)}
      />
    {/await}
  {/if}
</div>
