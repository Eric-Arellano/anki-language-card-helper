<script module lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';

const DESCRIPTIONS: Record<OptionalCardType, string> = {
  Writing: 'You see the English and type the Hebrew, which also helps you speak.',
  Listening: 'You hear the Hebrew and recall the English.',
};
</script>

<script lang="ts">
// A checkbox covers new words, and a button under it offers to change the cards already in the deck.
// *Rejected: changing those along with the checkbox, because the learner may have chosen some of them
// one at a time.*

import { OPTIONAL_CARD_TYPES } from '@anki-hebrew/anki/card-types.ts';
import { onMount } from 'svelte';
import {
  type CardsInDeck,
  fetchCardsInDeck,
  turnCardsInDeck,
  turnCardType,
} from '#lib/api/anki.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
import Checkbox from '../ui/Checkbox.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import Section from '../ui/Section.svelte';

let {
  cardTypesOff,
  onchange,
  onread,
}: {
  cardTypesOff: readonly OptionalCardType[];
  onchange: (cardTypesOff: readonly OptionalCardType[]) => void;
  // Called once Anki has answered, or failed to.
  onread?: () => void;
} = $props();

let cardsInDeck: CardsInDeck | undefined = $state.raw();
// Only these offer to turn on the cards in the deck. Anki can't say why a card is suspended, so a
// learner who suspended a few of their own would otherwise see the offer for good.
let turnedOnHere: readonly OptionalCardType[] = $state.raw([]);

// What came of the last click.
type Outcome =
  | { kind: 'none' }
  | { kind: 'saved' }
  | { kind: 'turning' }
  | { kind: 'turned'; cards: string; on: boolean }
  | Failure;
let outcome: Outcome = $state.raw({ kind: 'none' });
const turning = $derived.by(() => outcome.kind === 'turning');

// Read each time Settings opens, because the learner may have added words since.
async function read() {
  try {
    cardsInDeck = await fetchCardsInDeck();
  } catch (error) {
    outcome = describeFailure("The card helper couldn't count the cards in your deck.", error);
  }
  onread?.();
}

onMount(read);

function show(cardType: OptionalCardType, on: boolean) {
  const others = cardTypesOff.filter((each) => each !== cardType);
  onchange(on ? others : [...others, cardType]);
}

// Shown at once, and put back if Anki can't save it.
async function turn(cardType: OptionalCardType, on: boolean) {
  outcome = { kind: 'none' };
  show(cardType, on);
  if (on) turnedOnHere = [...turnedOnHere, cardType];
  try {
    await turnCardType(cardType, on);
    outcome = { kind: 'saved' };
  } catch (error) {
    show(cardType, !on);
    outcome = describeFailure("The card helper couldn't change your cards.", error);
  }
}

// How many cards in the deck don't match the checkbox.
function countToTurn(cardType: OptionalCardType): number {
  const counts = cardsInDeck?.[cardType];
  if (counts === undefined) return 0;
  if (cardTypesOff.includes(cardType)) return counts.on;
  return turnedOnHere.includes(cardType) ? counts.off : 0;
}

function nameCards(count: number, cardType: OptionalCardType): string {
  return `${count} ${cardType} ${count === 1 ? 'card' : 'cards'}`;
}

async function turnInDeck(cardType: OptionalCardType, on: boolean) {
  const cards = nameCards(countToTurn(cardType), cardType);
  outcome = { kind: 'turning' };
  try {
    cardsInDeck = await turnCardsInDeck(cardType, on);
    outcome = { kind: 'turned', cards, on };
  } catch (error) {
    outcome = describeFailure("The card helper couldn't change the cards in your deck.", error);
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
      {@const count = countToTurn(cardType)}
      {#if count > 0}
        {@const on = !cardTypesOff.includes(cardType)}
        <!-- In line with the label above. -->
        <div class="space-y-1 pl-7">
          <button
            type="button"
            class="text-sm"
            disabled={turning}
            onclick={() => turnInDeck(cardType, on)}
          >
            Also turn {on ? 'on' : 'off'} {nameCards(count, cardType)} already in your deck
          </button>
          {#if on}
            <p class="hint">Any {cardType} cards you suspended in Anki will come back too.</p>
          {/if}
        </div>
      {/if}
    {/each}
  </fieldset>
  <div class="text-sm empty:-mt-4" aria-live="polite">
    {#if outcome.kind === 'saved'}
      <p class="text-green-400">✓ Saved in Anki.</p>
    {:else if outcome.kind === 'turned'}
      <p class="text-green-400">✓ Turned {outcome.on ? 'on' : 'off'} {outcome.cards}.</p>
    {:else if outcome.kind === 'failed'}
      <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
    {/if}
  </div>
</Section>
