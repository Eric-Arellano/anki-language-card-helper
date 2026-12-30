<script lang="ts">
import type { FieldKey, FieldValues, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { suggestBlocker, suggestRequest } from '@anki-hebrew/card/ai/suggest.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { ComponentProps } from 'svelte';
import Section from '../ui/Section.svelte';
import Examples from './Examples.svelte';
import FieldGrid from './FieldGrid.svelte';
import ReadingHint from './ReadingHint.svelte';
import type { ReadingHintState } from './reading-hint.svelte.ts';
import SuggestButton from './SuggestButton.svelte';
import WritingHint from './WritingHint.svelte';

let {
  inputs,
  partOfSpeech,
  edits,
  examples = $bindable(),
  held,
  sameMeaningSearch,
  readingHint,
  claudeReady,
  suggested = $bindable(),
  onedit,
  onclaudeoff,
}: {
  inputs: CardDraft['inputs'];
  partOfSpeech: PartOfSpeech;
  edits: FieldValues;
  examples: Example[];
  held: Held<CardDraft>;
  sameMeaningSearch: ComponentProps<typeof WritingHint>['sameMeaningSearch'];
  readingHint: ReadingHintState;
  claudeReady: boolean;
  // What Claude last wrote into each field.
  suggested: Suggestions;
  onedit: (field: FieldKey, value: string) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

const request = $derived(suggestRequest({ inputs, edits }, partOfSpeech));
// Claude's phrase replaces the app's draft as it fills a blank hint.
const editsToFill = $derived(readingHint.isDraft ? { ...edits, readingHint: '' } : edits);
const word = $derived(hebrewWord(inputs).trim());
</script>

{#snippet suggest()}
  <SuggestButton
    {request}
    blocker={suggestBlocker(request, { edits: editsToFill, examples })}
    edits={editsToFill}
    {examples}
    {onedit}
    onexamples={(filled) => (examples = filled)}
    {onclaudeoff}
    bind:suggested
  />
{/snippet}

<Section title="Hints and examples" actions={claudeReady ? suggest : undefined}>
  <FieldGrid>
    <WritingHint
      {partOfSpeech}
      {edits}
      held={held?.edits}
      suggestion={suggested.writingHint}
      {sameMeaningSearch}
      {onedit}
    />
    <ReadingHint
      {partOfSpeech}
      {edits}
      held={held?.edits}
      suggestion={suggested.readingHint}
      hint={readingHint}
      {onedit}
    />
    <Examples
      bind:examples
      {partOfSpeech}
      held={held?.examples}
      suggestion={suggested.examples}
      {word}
      withoutWord={examplesWithoutWord({ examples, inputs, formsField: edits.forms ?? '' })}
    />
  </FieldGrid>
</Section>
