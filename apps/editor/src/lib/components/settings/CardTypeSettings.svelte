<script module lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';

const DESCRIPTIONS: Record<OptionalCardType, string> = {
  Writing: 'The card shows the English. You type the Hebrew.',
  Listening: 'The card plays the Hebrew. You recall the English.',
};
</script>

<script lang="ts">
import { OPTIONAL_CARD_TYPES } from '@anki-hebrew/anki/card-types.ts';
import { turnCardType } from '#lib/api/anki.ts';
import { describeError, type Problem } from '#lib/problem.ts';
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

let problem: Problem | undefined = $state.raw();

const id = $props.id();

function showChoice(cardType: OptionalCardType, on: boolean) {
  const others = cardTypesOff.filter((each) => each !== cardType);
  onchange(on ? others : [...others, cardType]);
}

// Shown at once, and put back if Anki can't save it.
async function saveChoice(cardType: OptionalCardType, on: boolean) {
  problem = undefined;
  showChoice(cardType, on);
  try {
    await turnCardType(cardType, on);
  } catch (error) {
    showChoice(cardType, !on);
    problem = describeError(error);
  }
}
</script>

<Section title="Cards">
  <div class="max-w-2xl space-y-4">
    <p>
      Every word gets a Reading card, which shows the Hebrew and asks for the English. Choose which
      other cards your new words get.
    </p>
    {#each OPTIONAL_CARD_TYPES as cardType (cardType)}
      <div>
        <Checkbox
          label={cardType}
          describedBy="{id}-{cardType}"
          bind:checked={() => !cardTypesOff.includes(cardType), (on) => saveChoice(cardType, on)}
        />
        <p id="{id}-{cardType}" class="hint ml-7">{DESCRIPTIONS[cardType]}</p>
      </div>
    {/each}
    <p>Your choice affects only new cards. The cards already in your deck will stay the same.</p>
    {#if problem !== undefined}
      <ErrorMessage lead="The card helper couldn't save your choice." {problem} />
    {/if}
  </div>
</Section>
