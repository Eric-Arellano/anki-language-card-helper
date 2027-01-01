<script lang="ts">
import { type Held, textChange } from '@anki-hebrew/card/note/changed-from.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { focusOnMount } from '#lib/focus-on-mount.ts';
import ChangedFrom from './ChangedFrom.svelte';
import WiktionaryHas from './WiktionaryHas.svelte';

let {
  id,
  label,
  lang,
  required = true,
  takesFocus = false,
  value = $bindable(),
  held,
  choices = [],
  oninput,
}: {
  // For an input the save bar can name, from `inputId`.
  id?: string;
  label: string;
  lang: 'he' | 'en';
  required?: boolean;
  takesFocus?: boolean;
  value: string;
  held?: Held<string>;
  // Values the dictionary offers when it has more than one, or one that differs from a note's.
  choices?: readonly string[];
  // Called when the learner types or restores, but not when a choice or the dictionary fills it.
  oninput?: () => void;
} = $props();

function restore() {
  if (held === undefined) return;
  value = held;
  oninput?.();
}
</script>

<div class="grid content-start gap-1">
  <ChangedFrom {label} {lang} change={textChange(held, value)} onrestore={restore}>
    <label class="grid gap-1">
      <span class={['field-label', { 'required-mark': required }]}>{label}</span>
      <input
        {id}
        class="text-2xl"
        {lang}
        dir={lang === 'he' ? 'rtl' : 'ltr'}
        {required}
        {@attach takesFocus ? focusOnMount : undefined}
        bind:value
        {oninput}
      >
    </label>
  </ChangedFrom>
  {#if choices.length > 0}
    <WiktionaryHas
      {label}
      {lang}
      options={choices}
      isChosen={(choice) => isSamePointedText(value, choice)}
      onchoose={(choice) => (value = choice)}
    />
  {/if}
</div>
