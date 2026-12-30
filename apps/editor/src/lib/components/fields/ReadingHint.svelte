<script lang="ts">
import type { ComponentProps } from 'svelte';
import { HOW_TO_REPLACE_THE_DRAFT, neededReadingHintHelp } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import QuotedText from '../ui/QuotedText.svelte';
import Section from '../ui/Section.svelte';
import OtherReadings from './OtherReadings.svelte';
import type { ReadingHintState } from './reading-hint.svelte.ts';
import TextField from './TextField.svelte';

let {
  partOfSpeech,
  hint,
  onedit,
  ...rest
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  hint: ReadingHintState;
} = $props();

function useDraft(draft: string) {
  onedit('readingHint', draft);
  // The button goes away, and would drop the focus.
  document.getElementById(inputId('readingHint'))?.focus();
}
</script>

<!-- Outside the section, which comes and goes, so a screen reader announces that it came. -->
<p class="sr-only" aria-live="polite">
  {#if hint.others !== undefined}
    Your word now has a “Reading hint” section, after “Grammar”.
  {/if}
</p>

{#if hint.isShown}
  <Section title="Reading hint">
    <!-- Why the word has a hint comes first: beside the hint, or above it on a phone. -->
    <div class={['grid gap-x-8 gap-y-3', hint.others !== undefined && 'sm:grid-cols-2']}>
      {#if hint.others !== undefined}
        <OtherReadings others={hint.others} />
      {/if}
      <!-- In a block of its own, so the field doesn't take the rows and columns of the grid. -->
      <div>
        <TextField
          field="readingHint"
          {partOfSpeech}
          help={hint.others && neededReadingHintHelp(hint)}
          namedByTitle
          {onedit}
          {...rest}
        >
          {#snippet below()}
            <!-- Present from the start, so a screen reader announces what arrives in it. -->
            <div aria-live="polite">
              {#if hint.problem !== undefined}
                <ErrorMessage
                  lead="The card helper couldn't look up what else this word could be without niqqud."
                  problem={hint.problem}
                />
              {:else if hint.others !== undefined && hint.isMissing}
                {@const { hint: draft } = hint.others}
                <p class="hint text-amber-400">Write a hint, or use the card helper's draft.</p>
                <button
                  type="button"
                  class="mt-2 text-start text-sm"
                  onclick={() => useDraft(draft)}
                >
                  Use the draft: {draft}
                </button>
              {/if}
            </div>
            {#if hint.others !== undefined}
              <details class="hint">
                <summary class="cursor-pointer">How to write your own hint</summary>
                <p class="mt-1"><QuotedText text={HOW_TO_REPLACE_THE_DRAFT[partOfSpeech]} /></p>
              </details>
            {/if}
          {/snippet}
        </TextField>
      </div>
    </div>
  </Section>
{/if}
