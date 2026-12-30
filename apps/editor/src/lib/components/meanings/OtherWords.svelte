<script lang="ts">
import { type DeckWord, otherWordsFor } from '@anki-hebrew/card/meanings/other-words.ts';
import WordList from '../ui/WordList.svelte';

let {
  english,
  deckWords,
}: {
  // The meaning this shows under.
  english: string;
  // The deck's other words for any of the card's meanings.
  deckWords: readonly DeckWord[];
} = $props();

const { named, sharedSenses, namesEachOther, toldApart } = $derived(
  otherWordsFor(english, deckWords),
);

const andList = new Intl.ListFormat('en', { type: 'conjunction' });

function quoted(meanings: readonly string[]): string {
  return andList.format(meanings.map((meaning) => `“${meaning}”`));
}
</script>

{#if named.length > 0}
  <p class="hint">
    Your deck also has <WordList words={named} /> for {quoted(sharedSenses)}.
    {#if namesEachOther}
      Each word's Writing card will name the {named.length === 1 ? 'other' : 'others'}, like
    {:else}
      Your word's Writing card will say
    {/if}
    “not <WordList words={named} type="disjunction" />”. To learn the difference instead, add it to
    the meaning in brackets, like “boat (small)”.
  </p>
{/if}
{#if toldApart.length > 0}
  <!-- Only the learner can say whether the brackets are enough. -->
  <div class="hint">
    <p>Make sure your brackets tell your word apart from:</p>
    <ul class="list-disc ps-5">
      {#each toldApart as { word, meanings }, index (index)}
        <li><bdi lang="he" class="font-hebrew text-base">{word}</bdi>, {quoted(meanings)}</li>
      {/each}
    </ul>
  </div>
{/if}
