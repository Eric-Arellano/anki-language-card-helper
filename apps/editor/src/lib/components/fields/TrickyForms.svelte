<script lang="ts">
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { TrickyFormReason, TrickyForms } from '@anki-hebrew/card/tricky-forms.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import Checkbox from '../ui/Checkbox.svelte';
import Section from '../ui/Section.svelte';
import TrickyForm from './TrickyForm.svelte';
import type { TrickyFormCheckbox, TrickyFormsState } from './tricky-forms.svelte.ts';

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

{#snippet why(form: string, { kind, singular }: TrickyFormReason)}
  {#if kind === 'changed-stem'}
    {@render hebrew(form)}
    isn't just
    {@render hebrew(singular)}
    with a plural ending.
  {:else}
    {@const isMasculine = kind === 'masculine-with-ot'}
    {@render hebrew(form)}
    ends in <bdi lang="he">{isMasculine ? '־ות' : '־ים'}</bdi>, like most
    {isMasculine ? 'feminine' : 'masculine'}
    plurals, but
    {#if isSamePointedText(singular, wordPointed.trim())}
      the word
    {:else}
      {@render hebrew(singular)}
    {/if}
    is {isMasculine ? 'masculine' : 'feminine'}.
  {/if}
{/snippet}

{#snippet studyCard({ card, isChecked, check }: TrickyFormCheckbox)}
  {#snippet label()}
    {@const english = card.prompt === '' ? '' : `, “${card.prompt}”`}
    <!-- Raised to center the line on the checkbox, since the Hebrew makes it taller. -->
    <span class="-mt-0.5 block"> Study a card for {@render hebrew(card.answer)}{english} </span>
  {/snippet}
  <!-- Wrapped, because a binding keeps the first function it is given, which has an outdated offer. -->
  <Checkbox {label} bind:checked={() => isChecked, (next) => check(next)} />
{/snippet}

<!-- Outside the section, which comes and goes, so a screen reader announces that it came. -->
<p class="sr-only" aria-live="polite">
  {#if shown.some(({ checkbox, isInAnki }) => checkbox !== undefined && !isInAnki)}
    Your word now has a “Tricky forms” section, after “Grammar”.
  {/if}
</p>

{#if shown.length > 0}
  <Section title="Tricky forms">
    <div class="space-y-5">
      {#each shown as { key, explained, checkbox, place }, index (key)}
        <fieldset
          aria-labelledby={explained ? `${id}-${index}` : undefined}
          aria-label={explained ? undefined : 'Tricky form'}
          class="min-w-0 space-y-3 border-taupe-800 not-first:border-t not-first:pt-5"
        >
          {#if explained !== undefined}
            <p id="{id}-{index}">{@render why(explained.form, explained.reason)}</p>
          {/if}
          {#if checkbox !== undefined}
            {@render studyCard(checkbox)}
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
