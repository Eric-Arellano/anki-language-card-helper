<script lang="ts">
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { ComponentProps } from 'svelte';
import SameMeaningNotes from './SameMeaningNotes.svelte';
import TextField from './TextField.svelte';

let {
  edits,
  suggestion,
  sameMeaningSearch,
  ...rest
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  // What Claude last wrote here.
  suggestion: string | undefined;
  // The deck's other words for this English, which the hint tells apart.
  sameMeaningSearch: ComponentProps<typeof SameMeaningNotes>['search'];
} = $props();
</script>

<TextField
  field="writingHint"
  {edits}
  unread={isUnreadSuggestion(suggestion, edits.writingHint)}
  {...rest}
>
  {#snippet below()}
    <SameMeaningNotes
      search={sameMeaningSearch}
      hintBlank={(edits.writingHint ?? '').trim() === ''}
    />
  {/snippet}
</TextField>
