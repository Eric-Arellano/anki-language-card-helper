<script module lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';

const DESCRIPTIONS: Record<OptionalCardType, string> = {
  Writing: 'You see the English and type the Hebrew, which also helps you speak.',
  Listening: 'You hear the Hebrew and recall the English.',
};
</script>

<script lang="ts">
import { OPTIONAL_CARD_TYPES } from '@anki-hebrew/anki/card-types.ts';
import { turnCardType } from '#lib/api/anki.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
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
  <p class="max-w-2xl">
    Each card quizzes you on a word in a different way. Every word gets a Reading card, where you
    see the Hebrew and recall the English.
  </p>
  <fieldset class="space-y-2">
    <legend class="field-label mb-1">Which other cards do you want for new words?</legend>
    {#each OPTIONAL_CARD_TYPES as cardType (cardType)}
      {#snippet label()}
        {cardType}
        <span class="hint block">{DESCRIPTIONS[cardType]}</span>
      {/snippet}
      <Checkbox
        {label}
        bind:checked={() => !cardTypesOff.includes(cardType), (on) => turn(cardType, on)}
      />
    {/each}
  </fieldset>
  <p class="hint">Words already in your deck will keep their cards.</p>
  <div class="text-sm empty:-mt-4" aria-live="polite">
    {#if outcome.kind === 'saved'}
      <p class="text-green-400">✓ Saved in Anki.</p>
    {:else if outcome.kind === 'failed'}
      <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
    {/if}
  </div>
</Section>
