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
        {@const byAsides = hintBlank && notes.every((note) => note.toldApartByAsides)}
        <div class={['hint', hintBlank && !byAsides && 'text-amber-400']}>
          <p>
            {#if byAsides}
              Make sure your English meaning tells your word apart from:
            {:else if hintBlank}
              Your deck has other words for this English. To tell yours apart, write a hint or add
              to the meaning, like “car (formal)”:
            {:else}
              Make sure your hint tells your word apart from:
            {/if}
          </p>
          <ul class="list-disc ps-5">
            {#each notes as note (note.noteId)}
              <li>
                <bdi lang="he" class="font-hebrew text-base">{note.wordPointed || note.word}</bdi>
                <!-- In full while the learner's own meaning could still tell the two apart. -->
                also means {quoted(hintBlank ? note.theirMeanings : note.sharedMeanings)},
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
