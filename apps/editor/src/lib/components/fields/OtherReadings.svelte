<script lang="ts">
import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';
import type { ReadingHintPart } from '@anki-hebrew/card/reading-hint/reading-hint.ts';
import Checkbox from '../ui/Checkbox.svelte';
import type { OtherReadings } from './reading-hint.svelte.ts';

let {
  others,
  checked,
  oncheck,
}: {
  others: OtherReadings;
  // What the hint rules out, or `undefined` for a hint that the app didn't write, which has no checkboxes.
  // *Rejected: checkboxes that replace such a hint, because one click could lose what the learner typed.*
  checked: readonly ReadingHintPart[] | undefined;
  oncheck: (part: ReadingHintPart, isChecked: boolean) => void;
} = $props();

const id = $props.id();
</script>

{#snippet description({ pointed, form, definitions }: Homograph)}
  <!-- Larger than the text, since only the niqqud tells these words apart. -->
  <bdi lang="he" class="text-xl">{pointed}</bdi>,
  {#if form !== undefined}
    the {form === 'present for he' ? 'present' : 'past'} tense of
  {/if}
  <!-- The first only, as Wiktionary's entries show when picking one. -->
  “{definitions[0]}”
  {#if form === 'past for she'}
    for “she”
  {/if}
{/snippet}

<fieldset class="hint min-w-0 space-y-2" aria-labelledby={id}>
  <!-- Live, since the word changes as the learner edits it above. -->
  <p {id} aria-live="polite">
    Without niqqud, <bdi lang="he" class="text-base">{others.word}</bdi> could also be read as:
  </p>
  <ul class="space-y-1.5">
    {#each others.parts as part, index (index)}
      {#if checked === undefined}
        {#each part.readings as reading, index (index)}
          <!-- The bullet is as wide as a checkbox, so the words stay put when the learner starts typing. -->
          <li class="flex gap-2">
            <span class="w-5 shrink-0 text-center text-xl leading-6" aria-hidden="true">•</span>
            <span class="-mt-0.5">{@render description(reading)}</span>
          </li>
        {/each}
      {:else}
        {#snippet label()}
          <!-- Raised to center the first line on the checkbox, since the Hebrew makes it taller. -->
          <span class={['-mt-0.5 block', checked.includes(part) && 'text-taupe-200']}>
            {#each part.readings as reading, index (index)}
              <span class="block">{@render description(reading)}</span>
            {/each}
          </span>
        {/snippet}
        <li>
          <Checkbox
            {label}
            bind:checked={() => checked.includes(part), (isChecked) => oncheck(part, isChecked)}
          />
        </li>
      {/if}
    {/each}
  </ul>
  {#if checked !== undefined}
    <p>
      {#if checked.length === 0}
        Check any word you could mix up with yours.
      {:else}
        Uncheck any word you'd never mix up with yours.
      {/if}
    </p>
  {/if}
</fieldset>
