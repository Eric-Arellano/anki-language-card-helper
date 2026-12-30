<script lang="ts">
import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import { type Held, pairRows, textChange, withoutRow } from '@anki-hebrew/card/changed-from.ts';
import { blankExample, type Example, isBlankExample } from '@anki-hebrew/card/examples.ts';
import { untrack } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';
import Field from './Field.svelte';

let {
  examples = $bindable(),
  partOfSpeech,
  held,
  suggestion,
  word,
  withoutWord,
}: {
  examples: Example[];
  partOfSpeech: PartOfSpeech;
  // Marked row by row.
  held: Held<readonly Example[]>;
  // What Claude last wrote here.
  suggestion: readonly Example[] | undefined;
  // The word without niqqud, which the examples should use.
  word: string;
  // The index of each row whose Hebrew uses no form of the word.
  withoutWord: readonly number[];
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

<Field
  field="examples"
  {partOfSpeech}
  unread={isUnreadSuggestion(suggestion, examples)}
  isGroup
  namedByTitle
>
  {#snippet children({ labelId, describedBy })}
    <!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
    <fieldset
      id={inputId('examples')}
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      class="grid grid-cols-1 gap-3 sm:gap-2"
    >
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
      <button
        type="button"
        class="justify-self-start text-sm"
        onclick={() => (examples = [...examples, blankExample()])}
      >
        + Another example
      </button>
    </fieldset>
  {/snippet}
</Field>
