<script lang="ts">
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { ComponentProps } from 'svelte';
import { neededReadingHintHelp } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import OtherReadings from './OtherReadings.svelte';
import type { ReadingHintState } from './reading-hint.svelte.ts';
import TextField from './TextField.svelte';

let {
  partOfSpeech,
  edits,
  suggestion,
  hint,
  onedit,
  ...rest
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  // What Claude last wrote here.
  suggestion: string | undefined;
  hint: ReadingHintState;
} = $props();

function useDraft(draft: string) {
  onedit('readingHint', draft);
  // The button goes away, and would drop the focus.
  document.getElementById(inputId('readingHint'))?.focus();
}
</script>

<TextField
  field="readingHint"
  {partOfSpeech}
  help={hint.others && neededReadingHintHelp(partOfSpeech, hint)}
  {edits}
  unread={isUnreadSuggestion(suggestion, edits.readingHint)}
  {onedit}
  {...rest}
>
  {#snippet aboveHelp()}
    <OtherReadings others={hint.others} />
  {/snippet}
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
        <button type="button" class="mt-2 text-start text-sm" onclick={() => useDraft(draft)}>
          Use the draft: {draft}
        </button>
      {/if}
    </div>
  {/snippet}
</TextField>
