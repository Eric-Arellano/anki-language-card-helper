<script lang="ts">
import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { isNoReadingHint, NO_READING_HINT } from '@anki-hebrew/card/reading-hint/reading-hint.ts';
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
  edits,
  held,
  onedit,
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  hint: ReadingHintState;
} = $props();

// The choice of no hint is markup, so the text box and what it was show it as blank.
function withoutMarkup(fields: FieldValues): FieldValues {
  return isNoReadingHint(fields.readingHint ?? '') ? { ...fields, readingHint: '' } : fields;
}

function fillIn(value: string) {
  onedit('readingHint', value);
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
        <OtherReadings others={hint.others} checked={hint.checked} oncheck={hint.check} />
      {/if}
      <!-- In a block of its own, so the field doesn't take the rows and columns of the grid. -->
      <div>
        <TextField
          field="readingHint"
          {partOfSpeech}
          help={hint.others &&
            neededReadingHintHelp({
              isTheApps: hint.checked !== undefined,
              isMissing: hint.isMissing,
              isDeclined: hint.isDeclined,
            })}
          namedByTitle
          edits={withoutMarkup(edits)}
          held={held && withoutMarkup(held)}
          {onedit}
        >
          {#snippet below()}
            <!-- Present from the start, so a screen reader announces what arrives in it. -->
            <div aria-live="polite">
              {#if hint.problem !== undefined}
                <ErrorMessage
                  lead="The card helper couldn't look up what else this word could be without niqqud."
                  problem={hint.problem}
                />
              {:else if hint.checked !== undefined}
                <!-- The hint changes away from the checkbox that changed it. -->
                <p class="sr-only">
                  Your card will now show {hint.isDeclined ? 'nothing' : edits.readingHint} as its
                  hint.
                </p>
              {:else if hint.draft !== undefined}
                {@const { draft } = hint}
                {#if hint.isMissing}
                  <p class="hint mb-2 text-amber-400">
                    Write a hint, use the card helper's draft, or choose “No hint needed”.
                  </p>
                {/if}
                <div class="flex flex-wrap gap-2 text-sm">
                  <button type="button" class="text-start" onclick={() => fillIn(draft)}>
                    Use the draft: {draft}
                  </button>
                  {#if hint.isMissing}
                    <button type="button" onclick={() => fillIn(NO_READING_HINT)}>
                      No hint needed
                    </button>
                  {/if}
                </div>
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
