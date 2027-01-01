<script lang="ts">
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type {
  TrickyFormOffer,
  TrickyFormReason,
  TrickyForms,
} from '@anki-hebrew/card/tricky-forms.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import Checkbox from '../ui/Checkbox.svelte';
import Section from '../ui/Section.svelte';
import TrickyForm from './TrickyForm.svelte';
import type { TrickyFormsState } from './tricky-forms.svelte.ts';

let {
  partOfSpeech,
  wordPointed,
  trickyFormsState,
  trickyForms = $bindable(),
  held,
}: {
  partOfSpeech: PartOfSpeech;
  wordPointed: string;
  trickyFormsState: TrickyFormsState;
  trickyForms: TrickyForms;
  held: Held<TrickyForms>;
} = $props();

const id = $props.id();
const { shown } = $derived(trickyFormsState);
</script>

{#snippet hebrew(text: string)}
  <!-- Larger than the text, so the niqqud is legible. -->
  <bdi lang="he" class="text-xl">{text}</bdi>
{/snippet}

{#snippet why(form: string, reason: TrickyFormReason)}
  {#if 'masculine' in reason}
    {@render hebrew(form)}
    {#if reason.kind === 'first-vowel'}
      starts with a different vowel from {@render hebrew(reason.masculine)}.
    {:else}
      is said with “u”, but
      {@render hebrew(reason.masculine)}
      is said with “o”.
    {/if}
  {:else if reason.kind === 'changed-stem'}
    {@render hebrew(form)}
    isn't just
    {@render hebrew(reason.singular)}
    with a plural ending.
  {:else}
    {@const isMasculine = reason.kind === 'masculine-with-ot'}
    {@render hebrew(form)}
    ends in <bdi lang="he">{isMasculine ? '־ות' : '־ים'}</bdi>, like most
    {isMasculine ? 'feminine' : 'masculine'}
    plurals, but
    {#if isSamePointedText(reason.singular, wordPointed.trim())}
      the word
    {:else}
      {@render hebrew(reason.singular)}
    {/if}
    is {isMasculine ? 'masculine' : 'feminine'}.
  {/if}
{/snippet}

{#snippet checkbox(offer: TrickyFormOffer, isChecked: boolean)}
  {#snippet label()}
    {@const english = offer.prompt === '' ? '' : `, “${offer.prompt}”`}
    <!-- Raised to center the line on the checkbox, since the Hebrew makes it taller. -->
    <span class="-mt-0.5 block"> Add a card for {@render hebrew(offer.answer)}{english} </span>
  {/snippet}
  <Checkbox {label} bind:checked={() => isChecked, (next) => trickyFormsState.check(offer, next)} />
{/snippet}

<!-- Outside the section, which comes and goes, so a screen reader announces that it came. -->
<p class="sr-only" aria-live="polite">
  {#if shown.some(({ offer }) => offer !== undefined)}
    Your word now has a “Tricky forms” section, after “Grammar”.
  {/if}
</p>

{#if shown.length > 0}
  <Section title="Tricky forms">
    <div class="space-y-5">
      {#each shown as { key, offer, isCurrent, place }, index (key)}
        {@const hasReason = offer !== undefined && isCurrent}
        <fieldset
          aria-labelledby={hasReason ? `${id}-${index}` : undefined}
          aria-label={hasReason ? undefined : 'Tricky form'}
          class="min-w-0 space-y-3 border-taupe-800 not-first:border-t not-first:pt-5"
        >
          {#if offer !== undefined}
            {#if isCurrent}
              <p id="{id}-{index}">{@render why(offer.form, offer.reason)}</p>
            {/if}
            {@render checkbox(offer, place !== undefined)}
          {/if}
          {#if place !== undefined}
            <TrickyForm
              {place}
              {partOfSpeech}
              bind:prompt={trickyForms[place].prompt}
              bind:answer={trickyForms[place].answer}
              bind:images={trickyForms[place].images}
              held={held?.[place]}
            />
          {/if}
        </fieldset>
      {/each}
    </div>
  </Section>
{/if}
