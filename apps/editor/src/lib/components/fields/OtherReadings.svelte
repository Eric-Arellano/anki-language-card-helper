<script lang="ts">
import ErrorMessage from '../ui/ErrorMessage.svelte';
import type { ReadingHintState } from './reading-hint.svelte.ts';

let {
  hint,
  onusedraft,
}: {
  hint: ReadingHintState;
  // Puts the app's draft in the blank hint.
  onusedraft: (draft: string) => void;
} = $props();
</script>

<!-- Present from the start, so a screen reader announces what arrives in it. -->
<div aria-live="polite">
  {#if hint.problem !== undefined}
    <ErrorMessage
      lead="The card helper couldn't look up what else this word could be without niqqud."
      problem={hint.problem}
    />
  {:else if hint.others !== undefined}
    {@const { word, homographs, hint: draft } = hint.others}
    <div class={['hint', hint.isMissing && 'text-amber-400']}>
      <p>
        {#if hint.isMissing}
          <bdi lang="he" class="font-hebrew text-base">{word}</bdi> needs a hint, because it could
          also be read as:
        {:else if hint.isDraft}
          <bdi lang="he" class="font-hebrew text-base">{word}</bdi> could also be read as:
        {:else}
          Make sure your hint doesn't also fit:
        {/if}
      </p>
      <ul class="list-disc ps-5">
        {#each homographs as { pointed, form, definitions }, index (index)}
          <!-- Larger than the text, since only the niqqud tells these words apart. -->
          <li>
            <bdi lang="he" class="font-hebrew text-xl">{pointed}</bdi>,
            {#if form !== undefined}
              the {form === 'present for he' ? 'present' : 'past'} tense of
            {/if}
            <!-- The first only, as Wiktionary's entries show when picking one. -->
            “{definitions[0]}”
            {#if form === 'past for she'}
              for “she”
            {/if}
          </li>
        {/each}
      </ul>
    </div>
    {#if hint.isMissing}
      <button type="button" class="mt-2 text-start text-sm" onclick={() => onusedraft(draft)}>
        Use the draft: {draft}
      </button>
    {/if}
  {/if}
</div>
