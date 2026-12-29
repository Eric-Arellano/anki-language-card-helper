<script lang="ts">
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { ComponentProps } from 'svelte';
import OtherReadings from './OtherReadings.svelte';
import TextField from './TextField.svelte';

let {
  edits,
  suggestion,
  word,
  homographSearch,
  ...rest
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'edits' | 'held' | 'onedit'> & {
  // What Claude last wrote here.
  suggestion: string | undefined;
  // Without niqqud.
  word: string;
  // What else the word could be without niqqud, which the hint tells apart.
  homographSearch: ComponentProps<typeof OtherReadings>['search'];
} = $props();
</script>

<TextField
  field="readingHint"
  {edits}
  unread={isUnreadSuggestion(suggestion, edits.readingHint)}
  {...rest}
>
  {#snippet below()}
    <OtherReadings
      {word}
      search={homographSearch}
      hintBlank={(edits.readingHint ?? '').trim() === ''}
    />
  {/snippet}
</TextField>
