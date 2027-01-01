<script lang="ts">
// The Hebrew words for the English typed. The learner always picks, even from one.
import type { EnglishMatch } from '@anki-hebrew/card/entry/english-word.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import EntryChoices from './EntryChoices.svelte';

let {
  english,
  exact,
  others,
  onpick,
}: {
  english: string;
  // As `EnglishMatches` holds them.
  exact: readonly EnglishMatch[];
  others: readonly EnglishMatch[];
  onpick: (candidate: DictionaryCandidate) => void;
} = $props();

// A common word can have over a hundred others, best first.
const OTHERS_SHOWN = 4;
const folded = $derived(others.slice(OTHERS_SHOWN));
</script>

{#if exact.length === 0 && others.length === 0}
  <p class="hint">
    Wiktionary has no Hebrew word for “{english}”. Try another English word, or type the word in
    Hebrew.
  </p>
{:else}
  <div class="space-y-3">
    {#if exact.length > 0}
      <div>
        <p class="mb-2 font-medium">
          Which word for “{english}” do you mean? Pick one to start from Wiktionary.
        </p>
        <EntryChoices entries={exact} {onpick} />
      </div>
    {/if}
    {#if others.length > 0}
      <div>
        <p class="mb-2 font-medium">
          {#if exact.length > 0}
            Less exact matches
          {:else}
            {others.length === 1
              ? `This word may fit “${english}”. If not,`
              : `These words may fit “${english}”. If none does,`}
            try another English word, or type the word in Hebrew.
          {/if}
        </p>
        <EntryChoices entries={others.slice(0, OTHERS_SHOWN)} {onpick} />
        {#if folded.length > 0}
          <details class="mt-2">
            <summary class="mb-2 cursor-pointer text-sm">
              {folded.length} more {folded.length === 1 ? 'word' : 'words'}
            </summary>
            <EntryChoices entries={folded} {onpick} />
          </details>
        {/if}
      </div>
    {/if}
  </div>
{/if}
