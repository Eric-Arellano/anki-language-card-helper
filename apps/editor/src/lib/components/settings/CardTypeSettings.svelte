<script module lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';

const DESCRIPTIONS: Record<OptionalCardType, string> = {
  Writing: 'You see the English and type the Hebrew.',
  Listening: 'You hear the Hebrew and recall the English.',
};
</script>

<script lang="ts">
import { OPTIONAL_CARD_TYPES } from '@anki-hebrew/anki/card-types.ts';
import { turnCardType } from '#lib/api/anki.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
import { cardsNamed } from '#lib/save-messages.ts';
import Checkbox from '../ui/Checkbox.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import Section from '../ui/Section.svelte';

let {
  cardTypesOff,
  onchange,
}: {
  cardTypesOff: readonly OptionalCardType[];
  onchange: (cardTypesOff: readonly OptionalCardType[]) => void;
} = $props();

// What came of the last click.
type Outcome = { kind: 'none' } | { kind: 'saved' } | Failure;
let outcome: Outcome = $state.raw({ kind: 'none' });

const cardTypesOn = $derived(
  OPTIONAL_CARD_TYPES.filter((cardType) => !cardTypesOff.includes(cardType)),
);

function show(cardType: OptionalCardType, on: boolean) {
  const others = cardTypesOff.filter((each) => each !== cardType);
  onchange(on ? others : [...others, cardType]);
}

// Shown at once, and put back if Anki can't save it.
async function turn(cardType: OptionalCardType, on: boolean) {
  outcome = { kind: 'none' };
  show(cardType, on);
  try {
    await turnCardType(cardType, on);
    outcome = { kind: 'saved' };
  } catch (error) {
    show(cardType, !on);
    outcome = describeFailure("The card helper couldn't change your cards.", error);
  }
}
</script>

<Section title="Cards">
  <fieldset class="space-y-2">
    <legend class="field-label mb-1">Which cards do you want besides Reading?</legend>
    {#each OPTIONAL_CARD_TYPES as cardType (cardType)}
      {#snippet label()}
        <span class="mr-2">{cardType}</span>
        <span class="hint inline-block">{DESCRIPTIONS[cardType]}</span>
      {/snippet}
      <Checkbox
        {label}
        bind:checked={() => cardTypesOn.includes(cardType), (on) => turn(cardType, on)}
      />
    {/each}
  </fieldset>
  <div class="max-w-2xl space-y-2">
    <p aria-live="polite">Most new words will make {cardsNamed(['Reading', ...cardTypesOn])}.</p>
    <p class="hint">
      Every word gets a Reading card, which shows the Hebrew and asks for the English. Words already
      in your deck will keep their cards.
    </p>
  </div>
  <div class="text-sm empty:-mt-4" aria-live="polite">
    {#if outcome.kind === 'saved'}
      <p class="text-green-400">✓ Saved in Anki.</p>
    {:else if outcome.kind === 'failed'}
      <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
    {/if}
  </div>
</Section>
