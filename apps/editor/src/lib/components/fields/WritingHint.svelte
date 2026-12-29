<script lang="ts">
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { ComponentProps } from 'svelte';
import TextField from './TextField.svelte';

let {
  edits,
  suggestion,
  ...rest
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  // What Claude last wrote here.
  suggestion: string | undefined;
} = $props();
</script>

<TextField
  field="writingHint"
  {edits}
  unread={isUnreadSuggestion(suggestion, edits.writingHint)}
  {...rest}
/>
