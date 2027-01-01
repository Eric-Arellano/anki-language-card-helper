<script lang="ts">
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import { fieldsShownFor } from '@anki-hebrew/card/note/shown-fields.ts';
import type { TrickyForm, TrickyForms } from '@anki-hebrew/card/tricky-forms.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import FieldGrid from '../fields/FieldGrid.svelte';
import TextField from '../fields/TextField.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Section from '../ui/Section.svelte';
import GrammarInputs from './GrammarInputs.svelte';

let {
  inputs = $bindable(),
  edits = $bindable(),
  trickyForms,
  held,
  choices,
  unoffered,
  onusetrickyform,
}: {
  inputs: CardDraft['inputs'];
  edits: CardDraft['edits'];
  trickyForms: TrickyForms;
  held: Held<CardDraft>;
  choices: PrefillChoices;
  // What a loaded note holds for a chip that no chip offers.
  unoffered: UnofferedValues;
  onusetrickyform: (trickyForm: TrickyForm, text: Pick<TrickyForm, 'prompt' | 'answer'>) => void;
} = $props();
</script>

<Section title="Grammar">
  {#snippet actions()}
    <ExternalLink
      label={LINKS.pealim.label}
      url={buildLinkUrl(LINKS.pealim, inputs.word)}
      blankInput={INPUT_NAMES.word}
    />
  {/snippet}
  <GrammarInputs
    bind:inputs
    held={held?.inputs}
    {choices}
    {unoffered}
    {trickyForms}
    {onusetrickyform}
  />
  {#if inputs.partOfSpeech !== undefined && fieldsShownFor(inputs.partOfSpeech).includes('forms')}
    <FieldGrid>
      <TextField
        field="forms"
        partOfSpeech={inputs.partOfSpeech}
        value={edits.forms ?? ''}
        held={held && (held.edits.forms ?? '')}
        onedit={(value) => (edits.forms = value)}
      />
    </FieldGrid>
  {/if}
</Section>
