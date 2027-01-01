<script lang="ts">
import { quotedList } from '#lib/english-lists.ts';
import { cardsAre, cardsNamed, oneCardOrMore } from '#lib/save-messages.ts';
import WordList from '../ui/WordList.svelte';
import CardCheckboxes from './CardCheckboxes.svelte';
import CardsLine from './CardsLine.svelte';
import type { CardChoice } from './card-choice.svelte.ts';

// The cards a save makes, as one line, since most words keep them all. The line opens into a choice
// when the learner asks, or when there is a reason to leave out the Writing card.
// *Rejected: checkboxes on every word, because a newcomer can't choose between cards they haven't seen,
// and by the hundredth word they are noise.*
let { word, isNewWord, cardChoice }: { word: string; isNewWord: boolean; cardChoice: CardChoice } =
  $props();

let opened = $state(false);
const reason = $derived(cardChoice.writingReason);
const isOpen = $derived(opened || reason !== undefined);
// The cards the learner can't leave out.
const otherCards = $derived(
  cardChoice.cardsToStudy.filter((card) => !cardChoice.offered.some((offered) => offered === card)),
);
</script>

{#snippet whyLeaveOutWriting()}
  {#if reason?.kind === 'rare'}
    Wiktionary marks every meaning of <bdi lang="he">{word}</bdi> as rare or old. You may only need
    to understand the word.
  {:else if reason?.kind === 'sameEnglish'}
    You already have {reason.words.length === 1 ? 'a word' : 'words'} for
    {quotedList(reason.senses)}: <WordList words={reason.words} />. If you only need to understand
    <bdi lang="he">{word}</bdi>, leave out its Writing card.
  {/if}
{/snippet}

{#if cardChoice.offered.length > 0 && isOpen}
  <CardCheckboxes
    offered={cardChoice.offered}
    {cardChoice}
    whyLeaveOutWriting={reason && whyLeaveOutWriting}
    takesFocus={opened}
  >
    {#snippet legend()}
      {#if otherCards.length === 0}
        Which new cards do you want?
      {:else}
        {#if isNewWord}
          Adding <bdi lang="he">{word}</bdi> will make
        {:else}
          Saving will also make
        {/if}
        {oneCardOrMore(otherCards)}. Which others do you want?
      {/if}
    {/snippet}
  </CardCheckboxes>
{:else if cardChoice.offered.length > 0 || cardChoice.cardsToStudy.length > 0}
  <CardsLine
    onchange={cardChoice.offered.length === 0
      ? undefined
      : () => {
          opened = true;
        }}
  >
    {#if cardChoice.cardsToStudy.length === 0}
      The new {cardsAre(cardChoice.offered)} off.
    {:else if isNewWord}
      Adding <bdi lang="he">{word}</bdi> will make {cardsNamed(cardChoice.cardsToStudy)}.
    {:else}
      Saving will also make {cardsNamed(cardChoice.cardsToStudy)}.
    {/if}
  </CardsLine>
{/if}
