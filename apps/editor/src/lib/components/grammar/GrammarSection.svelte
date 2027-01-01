<script lang="ts">
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { formsToChoose } from '@anki-hebrew/card/grammar/needs.ts';
import { grammarSummary } from '@anki-hebrew/card/grammar/summary.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import { fieldsShownFor } from '@anki-hebrew/card/note/shown-fields.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import FieldGrid from '../fields/FieldGrid.svelte';
import TextField from '../fields/TextField.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Section from '../ui/Section.svelte';
import type { WordLookup } from '../word/word-lookup.svelte.ts';
import FormChoices from './FormChoices.svelte';
import GrammarInputs from './GrammarInputs.svelte';
import GrammarSummary from './GrammarSummary.svelte';
import type { GrammarFields } from './grammar-fields.svelte.ts';

let {
  inputs = $bindable(),
  edits = $bindable(),
  held,
  lookup,
  grammarFields,
  unoffered,
}: {
  inputs: CardDraft['inputs'];
  edits: CardDraft['edits'];
  held: Held<CardDraft>;
  lookup: WordLookup;
  grammarFields: GrammarFields;
  // What a loaded note holds for a chip that no chip offers.
  unoffered: UnofferedValues;
} = $props();
</script>

<Section title="Grammar">
  {#snippet actions()}
    <ExternalLink
      label={LINKS.pealim.label}
      url={buildLinkUrl(LINKS.pealim, inputs.word)}
      blankInput={INPUT_NAMES.word}
    />
    {#if inputs.partOfSpeech !== undefined}
      <!-- One button, so it keeps the focus when clicked. Each of the deck's words has an “Edit”
           too, so a screen reader hears what this one edits. -->
      <button
        type="button"
        class="text-sm"
        aria-label={grammarFields.isOpen ? undefined : 'Edit grammar'}
        disabled={grammarFields.isOpen && !grammarFields.canClose}
        onclick={grammarFields.toggle}
      >
        {grammarFields.isOpen ? 'Done' : 'Edit'}
      </button>
    {/if}
  {/snippet}
  {#if grammarFields.isOpen}
    <GrammarInputs bind:inputs held={held?.inputs} {lookup} {unoffered} />
    {#if inputs.partOfSpeech !== undefined && fieldsShownFor(inputs.partOfSpeech).includes('forms')}
      <FieldGrid>
        <TextField
          field="forms"
          partOfSpeech={inputs.partOfSpeech}
          value={edits.forms}
          held={held?.edits.forms}
          onedit={(value) => (edits.forms = value)}
        />
      </FieldGrid>
    {/if}
  {:else}
    <GrammarSummary facts={grammarSummary(inputs, edits.forms, lookup)} />
    {#if lookup.picked !== undefined}
      {@const { entry } = lookup.picked}
      {#each formsToChoose(inputs, lookup.choices) as form (form.key)}
        <FormChoices
          {form}
          word={entry.pointed ?? entry.title}
          isDeclined={lookup.declinedForms.includes(form.key)}
          onchoose={(chosen) => (inputs = chosen)}
          ondecline={() => lookup.declineForm(form.key)}
        />
      {/each}
    {/if}
  {/if}
</Section>
