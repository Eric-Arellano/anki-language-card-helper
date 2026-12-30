<script lang="ts">
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { ComponentProps } from 'svelte';
import { DRAFTED_READING_HINT_HELP } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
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
  help={hint.others && DRAFTED_READING_HINT_HELP[partOfSpeech]}
  {edits}
  unread={isUnreadSuggestion(suggestion, edits.readingHint)}
  {onedit}
  {...rest}
>
  {#snippet below()}
    <OtherReadings {hint} onusedraft={useDraft} />
  {/snippet}
</TextField>
