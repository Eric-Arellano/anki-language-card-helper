<script lang="ts" module>
export type NoneOfThese = { isChosen: boolean; onchoose: () => void };
</script>

<script lang="ts" generics="T extends string">
import type { Snippet } from 'svelte';

let {
  label,
  lang,
  lead,
  options,
  labelOf = (option) => option,
  isChosen,
  onchoose,
  none,
  isUnanswered = false,
}: {
  // The input's own label, naming the group for a screen reader.
  label: string;
  lang: 'he' | 'en';
  // What leads the chips, where “Wiktionary has” isn't enough.
  lead?: Snippet;
  options: readonly T[];
  labelOf?: (option: T) => string;
  isChosen: (option: T) => boolean;
  onchoose: (option: T) => void;
  // For options that the learner has to answer, even if only to want none of them.
  none?: NoneOfThese;
  isUnanswered?: boolean;
} = $props();
</script>

<fieldset class="flex flex-wrap items-center gap-1">
  <legend class="sr-only">Choices for {label}</legend>
  <!-- The legend names the plain lead for a screen reader, but not an instruction, which takes a
       line of its own so the chips stay together. -->
  {#if lead === undefined}
    <span class={['hint', { 'text-amber-400': isUnanswered }]} aria-hidden="true">
      {isUnanswered ? 'Choose one:' : 'Wiktionary has'}
    </span>
  {:else}
    <span class="hint basis-full">{@render lead()}</span>
  {/if}
  {#snippet chip(text: string, textLang: 'he' | 'en', isPressed: boolean, onclick: () => void)}
    <button
      type="button"
      class={[
        'chip px-2 py-0 aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white',
        textLang === 'he' ? 'text-lg' : 'text-sm',
      ]}
      lang={textLang}
      aria-pressed={isPressed}
      {onclick}
    >
      {text}
    </button>
  {/snippet}
  {#each options as option (option)}
    {@render chip(labelOf(option), lang, isChosen(option), () => onchoose(option))}
  {/each}
  {#if none !== undefined}
    {@render chip(
      options.length === 2 ? 'Neither' : 'None of these',
      'en',
      none.isChosen,
      none.onchoose,
    )}
  {/if}
</fieldset>
