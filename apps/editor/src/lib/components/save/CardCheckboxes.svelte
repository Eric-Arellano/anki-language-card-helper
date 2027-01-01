<script lang="ts">
import type { SettingsCardType } from '@anki-hebrew/anki/card-types.ts';
import type { Snippet } from 'svelte';
import { CARD_TYPE_HELP } from '#lib/card-type-help.ts';
import Checkbox from '../ui/Checkbox.svelte';
import type { CardChoice } from './card-choice.svelte.ts';

let {
  offered,
  cardChoice,
  legend,
  whyLeaveOutWriting,
  takesFocus,
}: {
  offered: readonly SettingsCardType[];
  cardChoice: CardChoice;
  legend: Snippet;
  // In place of what a Writing card asks.
  whyLeaveOutWriting?: Snippet | undefined;
  // Whether the learner just opened the choice with “Change”, which goes away as it is clicked and would
  // take the focus with it.
  takesFocus: boolean;
} = $props();

function focusFirstCheckbox(fieldset: HTMLFieldSetElement) {
  fieldset.querySelector('input')?.focus();
}
</script>

<fieldset class="mb-2 basis-full space-y-2" {@attach takesFocus ? focusFirstCheckbox : undefined}>
  <legend class="mb-2">{@render legend()}</legend>
  {#each offered as cardType (cardType)}
    {#snippet label()}
      {cardType}
      <span class="hint block">
        {#if cardType === 'Writing' && whyLeaveOutWriting !== undefined}
          {@render whyLeaveOutWriting()}
        {:else}
          {CARD_TYPE_HELP[cardType]}
        {/if}
      </span>
    {/snippet}
    <Checkbox
      {label}
      bind:checked={() => cardChoice.isOn(cardType), (on) => cardChoice.choose(cardType, on)}
    />
  {/each}
</fieldset>
