<script lang="ts">
import { CARD_TYPE_HELP } from '#lib/card-type-help.ts';
import { quotedList } from '#lib/quoted-list.ts';
import { cardsNamed } from '#lib/save-messages.ts';
import Checkbox from '../ui/Checkbox.svelte';
import WordList from '../ui/WordList.svelte';
import type { CardChoice, WritingReason } from './card-choice.svelte.ts';

// The cards a new word makes, as one line, since most words keep them all. The line opens into a choice
// when the learner asks, or when there is a reason to leave out the Writing card.
// *Rejected: checkboxes on every word, because a newcomer can't choose between cards they haven't seen,
// and by the hundredth word they are noise.*
let { word, cardChoice }: { word: string; cardChoice: CardChoice } = $props();

let opened = $state(false);
const reason = $derived(cardChoice.writingReason);
const isOpen = $derived(opened || reason !== undefined);
// The cards the learner can't leave out.
const otherCards = $derived(
  cardChoice.cardsToStudy.filter((card) => !cardChoice.offered.some((offered) => offered === card)),
);

// “Change” goes away as it is clicked, and would take the focus with it.
function focusFirstCheckbox(fieldset: HTMLFieldSetElement) {
  fieldset.querySelector('input')?.focus();
}
</script>

{#snippet whyLeaveOutWriting(reason: WritingReason)}
  {#if reason.kind === 'rare'}
    Wiktionary marks every meaning of <bdi lang="he">{word}</bdi> as rare or old. You may only need
    to understand the word.
  {:else}
    You already have {reason.words.length === 1 ? 'a word' : 'words'} for
    {quotedList(reason.senses)}: <WordList words={reason.words} />. If you only need to understand
    <bdi lang="he">{word}</bdi>, leave out its Writing card.
  {/if}
{/snippet}

{#if cardChoice.offered.length > 0 && isOpen}
  <fieldset class="mb-2 basis-full space-y-2" {@attach opened ? focusFirstCheckbox : undefined}>
    <legend class="mb-2">
      Adding <bdi lang="he">{word}</bdi> will make
      {otherCards.length === 1 ? `a ${otherCards[0]} card` : cardsNamed(otherCards)}. Which others
      do you want?
    </legend>
    {#each cardChoice.offered as cardType (cardType)}
      {#snippet label()}
        {cardType}
        <span class="hint block">
          {#if cardType === 'Writing' && reason !== undefined}
            {@render whyLeaveOutWriting(reason)}
          {:else}
            {CARD_TYPE_HELP[cardType]}
          {/if}
        </span>
      {/snippet}
      <Checkbox
        {label}
        bind:checked={() => cardChoice.isOn(cardType), (on) => cardChoice.choose(cardType, on)}
      />
    {/each}
  </fieldset>
{:else}
  <div class="flex basis-full items-center gap-3">
    <p>Adding <bdi lang="he">{word}</bdi> will make {cardsNamed(cardChoice.cardsToStudy)}.</p>
    {#if cardChoice.offered.length > 0}
      <button
        type="button"
        class="text-sm"
        aria-label="Change cards"
        onclick={() => {
          opened = true;
        }}
      >
        Change
      </button>
    {/if}
  </div>
{/if}
