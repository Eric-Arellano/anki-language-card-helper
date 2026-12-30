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
import Section from '../ui/Section.svelte';
import Examples from './Examples.svelte';
import SuggestButton from './SuggestButton.svelte';
import WritingHint from './WritingHint.svelte';

let {
  inputs,
  partOfSpeech,
  edits,
  examples = $bindable(),
  held,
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
  claudeReady: boolean;
  // What Claude last wrote into each field.
  suggested: Suggestions;
  onedit: (field: FieldKey, value: string) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

const request = $derived(suggestRequest({ inputs, edits }, partOfSpeech));
const word = $derived(hebrewWord(inputs).trim());
</script>

{#snippet suggest()}
  <SuggestButton
    {request}
    blocker={suggestBlocker(request, { edits, examples })}
    {edits}
    {examples}
    {onedit}
    onexamples={(filled) => (examples = filled)}
    {onclaudeoff}
    bind:suggested
  />
{/snippet}

<Section title="Writing hint and examples" actions={claudeReady ? suggest : undefined}>
  <div class="flex flex-col gap-3">
    <WritingHint
      {partOfSpeech}
      {edits}
      held={held?.edits}
      suggestion={suggested.writingHint}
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
  </div>
</Section>
