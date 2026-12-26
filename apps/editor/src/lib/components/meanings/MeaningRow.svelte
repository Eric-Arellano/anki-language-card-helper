<script lang="ts">
import { type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import {
  isBlankMeaning,
  type Meaning,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import { tick } from 'svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import PrepositionSelect from './PrepositionSelect.svelte';

let {
  label,
  index,
  count,
  isOnlyLine,
  held,
  prepositions,
  englishId,
  english = $bindable(),
  preposition = $bindable(),
  besideRemovable,
  onmove,
  onremove,
}: {
  label: string;
  // Where the row sits among the `count` meanings of the card.
  index: number;
  count: number;
  // Whether nothing else is listed, checked or not, so removing the row would only leave a blank one.
  isOnlyLine: boolean;
  // The meaning Anki holds for this row, blank for a row Anki lacks.
  held: Held<Meaning>;
  // Present for a verb, whose every meaning can take a preposition.
  prepositions: VerbPrepositions | undefined;
  englishId: string | undefined;
  english: Meaning['english'];
  preposition: Meaning['preposition'];
  // Whether another row has a remove button, so one without keeps its controls in line.
  besideRemovable: boolean;
  onmove: (by: -1 | 1) => void;
  // Absent for one of Wiktionary's definitions, which its checkbox takes off the card.
  onremove: (() => void) | undefined;
} = $props();

const blank = $derived(isBlankMeaning({ english }));

let up: HTMLButtonElement | undefined = $state();
let down: HTMLButtonElement | undefined = $state();

// The browser drops the focus from a row that moves, so it goes back to the arrow, or to the other
// arrow at the end of the list, for the keyboard to carry on from.
async function move(by: -1 | 1) {
  onmove(by);
  await tick();
  const [pressed, other] = by === -1 ? [up, down] : [down, up];
  (pressed?.disabled ? other : pressed)?.focus();
}
</script>

<!-- Aligned by their tops, so a marker under one control leaves the rest in line. `py-2` gives
     each button the height of a text-2xl input. On a phone a verb's English takes a line of its
     own, since beside a preposition and the buttons it would show only a few letters. -->
<div class="flex flex-wrap items-start gap-2 sm:flex-nowrap">
  <div class={['min-w-0 grow', prepositions === undefined ? 'basis-0' : 'basis-full sm:basis-0']}>
    <ChangedFrom
      {label}
      lang="en"
      change={textChange(held?.english, english)}
      onrestore={() => (english = held?.english ?? '')}
    >
      <input
        id={englishId}
        class="w-full text-2xl"
        lang="en"
        aria-label={label}
        placeholder="English meaning"
        required={index === 0}
        bind:value={english}
      >
    </ChangedFrom>
  </div>
  {#if prepositions !== undefined}
    <PrepositionSelect
      label="Preposition for {english.trim() || label}"
      held={held && (held.preposition ?? '')}
      suggested={prepositions.suggested}
      bind:value={preposition}
    />
  {/if}
  {#if count > 1}
    <button
      type="button"
      class="w-8 shrink-0 px-0 py-2"
      aria-label="Move {label} up"
      bind:this={up}
      disabled={index === 0}
      onclick={() => move(-1)}
    >
      ↑
    </button>
    <button
      type="button"
      class="w-8 shrink-0 px-0 py-2"
      aria-label="Move {label} down"
      bind:this={down}
      disabled={index === count - 1}
      onclick={() => move(1)}
    >
      ↓
    </button>
  {/if}
  {#if onremove !== undefined}
    <button
      type="button"
      class="w-8 shrink-0 px-0 py-2"
      aria-label="{isOnlyLine ? 'Clear' : 'Remove'} {label}"
      disabled={isOnlyLine && blank}
      onclick={onremove}
    >
      ×
    </button>
  {:else if besideRemovable}
    <span class="w-8 shrink-0" aria-hidden="true"></span>
  {/if}
</div>
