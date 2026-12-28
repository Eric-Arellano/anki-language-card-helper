<script lang="ts">
import type { SameMeaningNote } from '#lib/anki/same-meaning-notes.ts';
import { describeError } from '#lib/problem.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';

let {
  search,
  hintBlank,
}: {
  // `undefined` before there is a meaning, and the promise's `undefined` while typing goes on.
  search: Promise<SameMeaningNote[] | undefined> | undefined;
  hintBlank: boolean;
} = $props();

const quotedList = new Intl.ListFormat('en', { type: 'conjunction' });

function quoted(meanings: string[]): string {
  return quotedList.format(meanings.map((meaning) => `“${meaning}”`));
}
</script>

<!-- Present from the start, so a screen reader announces what arrives in it. -->
<div aria-live="polite">
  {#if search !== undefined}
    {#await search then notes}
      {#if notes !== undefined && notes.length > 0}
        {@const byBrackets = hintBlank && notes.every((note) => note.toldApartByBrackets)}
        <div class={['hint', hintBlank && !byBrackets && 'text-amber-400']}>
          <p>
            {#if byBrackets}
              Make sure the brackets in your meaning tell your word apart from:
            {:else if hintBlank}
              Your deck has other words for this English, so say which one you want:
            {:else}
              Make sure your hint tells your word apart from:
            {/if}
          </p>
          <ul class="list-disc ps-5">
            {#each notes as note (note.noteId)}
              <li>
                <bdi lang="he" class="font-hebrew text-base">{note.wordPointed || note.word}</bdi>
                <!-- In full beside the brackets, so the learner can compare the two. -->
                also means {quoted(byBrackets ? note.theirMeanings : note.sharedMeanings)},
                {#if note.writingHint === ''}
                  and has no hint yet.
                {:else}
                  with the hint “{note.writingHint}”.
                {/if}
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    {:catch error}
      <ErrorMessage
        lead="The card helper couldn't search your deck for this English meaning."
        problem={describeError(error)}
      />
    {/await}
  {/if}
</div>
