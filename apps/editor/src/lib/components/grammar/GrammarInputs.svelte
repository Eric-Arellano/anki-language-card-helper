<script lang="ts">
import type { GrammarFormKey } from '@anki-hebrew/card/grammar/forms.ts';
import { misspellsWord } from '@anki-hebrew/card/grammar/needs.ts';
import { inputName, wordLabel } from '@anki-hebrew/card/input-names.ts';
import { type CardInputsDraft, requiresPointedWord } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import { inputId } from '#lib/input-ids.ts';
import TextInput from '../ui/TextInput.svelte';
import type { NoneOfThese } from '../ui/WiktionaryHas.svelte';
import type { WordLookup } from '../word/word-lookup.svelte.ts';
import AdjectiveInputs from './AdjectiveInputs.svelte';
import NounInputs from './NounInputs.svelte';
import VerbInputs from './VerbInputs.svelte';

let {
  inputs = $bindable(),
  held,
  lookup,
  unoffered,
}: {
  inputs: CardInputsDraft;
  held: Held<CardInputsDraft>;
  lookup: Pick<WordLookup, 'choices' | 'declinedForms' | 'declineForm'>;
  // What a loaded note holds for a chip that no chip offers.
  unoffered: UnofferedValues;
} = $props();

const choices = $derived(lookup.choices);

function noneOf(form: GrammarFormKey): NoneOfThese {
  return {
    isChosen: lookup.declinedForms.includes(form),
    onchoose: () => lookup.declineForm(form),
  };
}
</script>

<div class="space-y-4">
  <!-- The pointed word (a verb's infinitive) leads each part of speech's row of forms, so every
       pointed form copied from a dictionary sits in one row. -->
  {#snippet pointedInput()}
    <div class="grid content-start gap-1">
      <TextInput
        id={inputId('wordPointed')}
        label={wordLabel(inputs, 'with')}
        lang="he"
        required={requiresPointedWord(inputs)}
        choices={choices.wordPointed}
        held={held?.wordPointed}
        bind:value={inputs.wordPointed}
      />
      {#if misspellsWord(inputs)}
        <p class="text-sm text-amber-400" aria-live="polite">
          The {inputName('wordPointed', inputs)} doesn't have the same letters as
          <bdi lang="he">{inputs.word.trim()}</bdi>.
        </p>
      {/if}
    </div>
  {/snippet}
  {#if inputs.partOfSpeech === 'noun'}
    <NounInputs
      bind:noun={inputs.noun}
      bind:root={inputs.root}
      held={held?.noun}
      heldRoot={held?.root}
      choices={choices.noun}
      rootChoices={choices.root}
      {noneOf}
      {unoffered}
    >
      {@render pointedInput()}
    </NounInputs>
  {:else if inputs.partOfSpeech === 'verb'}
    <VerbInputs
      bind:verb={inputs.verb}
      bind:root={inputs.root}
      held={held?.verb}
      heldRoot={held?.root}
      choices={choices.verb}
      rootChoices={choices.root}
      {noneOf}
      {unoffered}
    >
      {@render pointedInput()}
    </VerbInputs>
  {:else if inputs.partOfSpeech === 'adjective'}
    <AdjectiveInputs
      bind:adjective={inputs.adjective}
      bind:root={inputs.root}
      held={held?.adjective}
      heldRoot={held?.root}
      choices={choices.adjective}
      rootChoices={choices.root}
      {noneOf}
    >
      {@render pointedInput()}
    </AdjectiveInputs>
  {:else}
    <div class="forms-row">{@render pointedInput()}</div>
  {/if}
</div>
