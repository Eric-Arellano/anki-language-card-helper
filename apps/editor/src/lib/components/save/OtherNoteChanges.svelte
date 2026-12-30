<script lang="ts">
import type { NamingEffect, OtherNoteChange } from '@anki-hebrew/card/meanings/other-notes.ts';
import WordList from '../ui/WordList.svelte';

// What the review says of the deck's other words, whose cards a save changes too. One sentence covers
// every word that changes alike, so the review stays short however many words share the English.
// *Rejected: a line for each word with all its card will say, because the lines read alike and fill a
// phone's screen.*
let { changes }: { changes: readonly OtherNoteChange[] } = $props();

type WordsWithEffect = { effect: NamingEffect; words: string[] };

// Each kind of effect names the same word, the one being saved.
const wordsByEffect: WordsWithEffect[] = $derived(
  (['startsNaming', 'stopsNaming', 'updatesOtherNames'] as const).flatMap((kind) => {
    const written = changes.filter(
      ({ effect, newMeaningsHtml }) => effect.kind === kind && newMeaningsHtml !== undefined,
    );
    const [first] = written;
    if (first === undefined) return [];
    return { effect: first.effect, words: written.map(({ word }) => word) };
  }),
);
const wordsLeftAlone = $derived(
  changes.filter(({ newMeaningsHtml }) => newMeaningsHtml === undefined).map(({ word }) => word),
);
</script>

{#each wordsByEffect as { effect, words } (effect.kind)}
  <p class="basis-full">
    <WordList {words} /> will change too.
    {words.length === 1 ? 'Its Writing card' : 'Their Writing cards'}
    {#if effect.kind === 'updatesOtherNames'}
      will name your deck's other words with the same English.
    {:else}
      will {effect.kind === 'startsNaming' ? 'also' : 'no longer'} say “not
      <WordList words={[effect.word]} />”.
    {/if}
  </p>
{/each}
{#if wordsLeftAlone.length > 0}
  <p class="basis-full text-taupe-400">
    <WordList words={wordsLeftAlone} /> won't change, because someone edited
    {wordsLeftAlone.length === 1 ? 'its' : 'their'} English in Anki. To update
    {wordsLeftAlone.length === 1
      ? 'the word, open and save it'
      : 'the words, open and save each one'}
    here.
  </p>
{/if}
