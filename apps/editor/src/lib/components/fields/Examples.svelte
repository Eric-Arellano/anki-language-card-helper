<script lang="ts">
import { blankExample, type Example, isBlankExample } from '@anki-hebrew/card/examples.ts';
import {
  type Held,
  pairRows,
  textChange,
  withoutRow,
} from '@anki-hebrew/card/note/changed-from.ts';
import { type Snippet, untrack } from 'svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';

let {
  examples = $bindable(),
  held,
  word,
  withoutWord,
  addWithClaude,
}: {
  examples: Example[];
  // Marked row by row.
  held: Held<readonly Example[]>;
  // The word without niqqud, which the examples should use.
  word: string;
  // The index of each row whose Hebrew uses no form of the word.
  withoutWord: readonly number[];
  // Claude's button, for a learner who has Claude.
  addWithClaude: Snippet | undefined;
} = $props();

// Each row's index when Anki's version was last loaded or saved, when the rows lined up with it.
const began = $derived(held && untrack(() => new Map(examples.map((row, index) => [row, index]))));

const pairing = $derived(
  held &&
    pairRows(held, examples, {
      fields: (row) => [row.hebrew, row.english],
      isBlank: isBlankExample,
      began: (row) => began?.get(row),
    }),
);

// A copy, since a restored row's inputs write into it.
function restore(row: Example, at: number) {
  examples = examples.toSpliced(at, 0, { ...row });
}
</script>

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<div class="grid grid-cols-1 gap-3 text-base sm:gap-2">
  {#each examples as example, index (example)}
    {@const number = index + 1}
    <div class="grid grid-cols-1 gap-1">
      <div class="flex items-start gap-2">
        <!-- The Hebrew and its English sit side by side, and stack on a phone. The gap leaves
             room for a marker's edge, which sits in a negative margin. -->
        <div class="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-3">
          <ChangedFrom
            label="Example {number} in Hebrew"
            lang="he"
            change={textChange(pairing && (pairing.was[index]?.hebrew ?? ''), example.hebrew)}
            onrestore={() => (example.hebrew = pairing?.was[index]?.hebrew ?? '')}
          >
            <input
              class="font-hebrew text-xl"
              lang="he"
              dir="rtl"
              aria-label="Example {number} in Hebrew"
              placeholder="Hebrew"
              aria-describedby={withoutWord.includes(index)
                ? `example-${index}-without-word`
                : undefined}
              bind:value={example.hebrew}
            >
          </ChangedFrom>
          <ChangedFrom
            label="Example {number} in English"
            lang="en"
            change={textChange(pairing && (pairing.was[index]?.english ?? ''), example.english)}
            onrestore={() => (example.english = pairing?.was[index]?.english ?? '')}
          >
            <input
              class="text-base sm:text-xl"
              lang="en"
              aria-label="Example {number} in English"
              placeholder="English"
              bind:value={example.english}
            >
          </ChangedFrom>
        </div>
        <button
          type="button"
          class="w-8 shrink-0 self-center px-0"
          aria-label="{examples.length === 1 ? 'Clear' : 'Remove'} example {number}"
          disabled={examples.length === 1 && isBlankExample(example)}
          onclick={() => (examples = withoutRow(examples, index, blankExample))}
        >
          ×
        </button>
      </div>
      {#if withoutWord.includes(index)}
        <p id="example-{index}-without-word" class="hint text-amber-400" aria-live="polite">
          This example doesn't use any form of <bdi lang="he">{word}</bdi>.
        </p>
      {/if}
    </div>
  {/each}
  {#each pairing?.removed ?? [] as { index, row, at } (index)}
    <RemovedRow label="example {index + 1}" onrestore={() => restore(row, at)}>
      <bdi lang="he">{row.hebrew}</bdi>
      — <bdi lang="en">{row.english}</bdi>
    </RemovedRow>
  {/each}
  <!-- Both ways to add, where what they add shows up.
       *Rejected: Claude's button above the examples, because it seemed to rewrite them.* -->
  <div class="flex flex-wrap items-start gap-2 text-sm">
    <button type="button" onclick={() => (examples = [...examples, blankExample()])}>
      + Another example
    </button>
    {#if addWithClaude}
      <!-- The basis keeps a long status from pushing the button onto a line of its own. -->
      <div class="min-w-0 flex-1 basis-60">{@render addWithClaude()}</div>
    {/if}
  </div>
</div>
