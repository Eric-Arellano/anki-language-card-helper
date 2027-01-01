<script lang="ts">
import {
  isBlankMeaning,
  type Meaning,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import { type Held, textChange } from '@anki-hebrew/card/note/changed-from.ts';
import { tick } from 'svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import PrepositionSelect from './PrepositionSelect.svelte';

let {
  label,
  index,
  count,
  held,
  prepositions,
  englishId,
  english = $bindable(),
  preposition = $bindable(),
  onrestore,
  onmove,
  removal,
  onremove,
}: {
  label: string;
  // Where the row sits among the `count` meanings of the card.
  index: number;
  count: number;
  // The meaning Anki holds for this row, blank for a row Anki lacks.
  held: Held<Meaning>;
  // Present for a verb, whose every meaning can take a preposition.
  prepositions: VerbPrepositions | undefined;
  englishId: string | undefined;
  english: Meaning['english'];
  preposition: Meaning['preposition'];
  // Puts back the English that Anki holds.
  onrestore: () => void;
  onmove: (by: -1 | 1) => void;
  // `clear` where taking the row off the card would only leave a blank one.
  removal: 'remove' | 'clear';
  onremove: () => void;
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
    <ChangedFrom {label} lang="en" change={textChange(held?.english, english)} {onrestore}>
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
  <button
    type="button"
    class="w-8 shrink-0 px-0 py-2"
    aria-label="{removal === 'clear' ? 'Clear' : 'Remove'} {label}"
    disabled={removal === 'clear' && blank}
    onclick={onremove}
  >
    ×
  </button>
</div>
