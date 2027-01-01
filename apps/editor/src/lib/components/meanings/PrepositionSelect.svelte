<script lang="ts">
import {
  PREPOSITION_CHOICES,
  type PrepositionChoice,
  prepositionLabel,
} from '@anki-hebrew/card/meanings/line.ts';
import { type Held, textChange } from '@anki-hebrew/card/note/changed-from.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';

let {
  label,
  value = $bindable(),
  held,
  suggested,
}: {
  label: string;
  // `undefined` until the learner chooses, so nothing is chosen for them.
  value: PrepositionChoice | undefined;
  // '' when unchosen.
  held: Held<PrepositionChoice | ''>;
  // From the dictionary, marked but never chosen.
  suggested: readonly GovernedPreposition[];
} = $props();

const others = $derived(
  PREPOSITION_CHOICES.filter((choice) => !suggested.some((each) => each === choice)),
);

// Compared by label, which is what the marker shows.
const change = $derived(
  held === undefined ? undefined : textChange(labelOf(held), labelOf(value ?? '')),
);

function labelOf(choice: PrepositionChoice | ''): string {
  return choice === '' ? '' : prepositionLabel(choice);
}

// The blank option is unchosen, and choosing it is how a choice is cleared.
function setValue(chosen: PrepositionChoice | '') {
  value = chosen === '' ? undefined : chosen;
}
</script>

{#snippet option(choice: PrepositionChoice)}
  <option value={choice} lang={choice === 'none' ? 'en' : 'he'}>{prepositionLabel(choice)}</option>
{/snippet}

<!-- A fixed width, so the selects line up down the rows, and a marker's line wraps under its select
     rather than widening it. -->
<div class="w-36 shrink-0">
  <ChangedFrom
    {label}
    lang="he"
    {change}
    onrestore={() => (value = held === '' ? undefined : held)}
  >
    <!-- "Not sure" at the body's size, since it isn't an answer, and a preposition at the Hebrew
         size. Both keep the height of the English input beside them. -->
    <select
      class={['h-10.5 w-full', value === undefined ? 'text-base' : 'text-2xl']}
      aria-label={label}
      bind:value={() => value ?? '', setValue}
    >
      <option value="">Not sure</option>
      <!-- Wiktionary's suggestions are grouped, not tagged in their text, so a closed select still
         shows only the preposition. -->
      {#if suggested.length > 0}
        <optgroup label="Wiktionary suggests">
          {#each suggested as choice (choice)}
            {@render option(choice)}
          {/each}
        </optgroup>
        <optgroup label="Others">
          {#each others as choice (choice)}
            {@render option(choice)}
          {/each}
        </optgroup>
      {:else}
        {#each others as choice (choice)}
          {@render option(choice)}
        {/each}
      {/if}
    </select>
  </ChangedFrom>
</div>
