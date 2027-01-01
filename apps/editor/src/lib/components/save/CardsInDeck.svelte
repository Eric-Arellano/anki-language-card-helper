<script lang="ts">
import { untrack } from 'svelte';
import { cardsAre, cardsNamed, oneCardOrMore } from '#lib/save-messages.ts';
import CardCheckboxes from './CardCheckboxes.svelte';
import CardsLine from './CardsLine.svelte';
import type { CardChoice } from './card-choice.svelte.ts';

// The cards that a word in the deck already has, for the learner to turn off or on.
let { word, cardChoice }: { word: string; cardChoice: CardChoice } = $props();

// Open again after a review the learner canceled, so the checkboxes show what they changed.
const startsOpen = untrack(() =>
  [...cardChoice.turnedOn, ...cardChoice.turnedOff].some((changed) =>
    cardChoice.offeredInDeck.some((cardType) => cardType === changed),
  ),
);
let opened = $state(startsOpen);
const offered = $derived(cardChoice.offeredInDeck);
const studied = $derived(cardChoice.cardsStudied);
const otherCards = $derived(studied.filter((card) => !offered.some((each) => each === card)));
const off = $derived(offered.filter((cardType) => !studied.includes(cardType)));
</script>

{#if offered.length > 0 && opened}
  <CardCheckboxes {offered} {cardChoice} takesFocus={!startsOpen}>
    {#snippet legend()}
      {#if otherCards.length === 0}
        Which cards do you want for <bdi lang="he">{word}</bdi>?
      {:else}
        You study <bdi lang="he">{word}</bdi> with {oneCardOrMore(otherCards)}. Which others do you
        want?
      {/if}
    {/snippet}
  </CardCheckboxes>
{:else if offered.length > 0}
  <CardsLine
    onchange={() => {
      opened = true;
    }}
  >
    {#if studied.length > 0}
      You study <bdi lang="he">{word}</bdi> with {cardsNamed(studied)}.
    {/if}
    {#if off.length > 0}
      The {cardsAre(off)} off.
    {/if}
  </CardsLine>
{/if}
