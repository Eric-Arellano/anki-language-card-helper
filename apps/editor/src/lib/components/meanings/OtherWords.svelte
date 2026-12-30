<script lang="ts">
import { type DeckWord, otherWordsFor } from '@anki-hebrew/card/meanings/other-words.ts';

let {
  english,
  deckWords,
}: {
  // The meaning this shows under.
  english: string;
  // The deck's other words for any of the card's meanings.
  deckWords: readonly DeckWord[];
} = $props();

const { named, sharedSenses, toldApart } = $derived(otherWordsFor(english, deckWords));

const andList = new Intl.ListFormat('en', { type: 'conjunction' });
const orList = new Intl.ListFormat('en', { type: 'disjunction' });

function quoted(meanings: readonly string[]): string {
  return andList.format(meanings.map((meaning) => `“${meaning}”`));
}
</script>

{#snippet words(list: Intl.ListFormat)}
  {#each list.formatToParts(named) as { type, value }, index (index)}
    {#if type === 'element'}
      <bdi lang="he" class="font-hebrew text-base">{value}</bdi>
    {:else}
      {value}
    {/if}
  {/each}
{/snippet}

{#if named.length > 0}
  <p class="hint">
    Your deck also has {@render words(andList)} for {quoted(sharedSenses)}, so the Writing card will
    say “not {@render words(orList)}”. To learn the difference instead, add it to the meaning in
    brackets, like “car (formal)”.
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
