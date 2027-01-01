<script lang="ts" generics="T extends string">
import { type Held, textChange } from '@anki-hebrew/card/note/changed-from.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import WiktionaryHas from '../ui/WiktionaryHas.svelte';
import UnofferedValue from './UnofferedValue.svelte';

const uid = $props.id();
const errorId = `${uid}-error`;

let {
  id,
  legend,
  name = uid,
  options,
  value = $bindable(),
  held,
  offered = [],
  unoffered,
}: {
  // For a group the save bar can name, from `inputId`.
  id?: string;
  legend: string;
  // Distinguishes this group's radios from any other group's on the page.
  name?: string;
  options: readonly { value: T; label: string }[];
  // `undefined` until the learner chooses, so nothing is chosen for them.
  value: T | undefined;
  // '' when unchosen.
  held?: Held<T | ''>;
  // What the dictionary has where a note holds something else, offered beside the options.
  offered?: readonly T[];
  // What a loaded note holds that no option is, shown until the learner chooses.
  unoffered?: string;
} = $props();

const shownUnoffered = $derived(value === undefined ? unoffered : undefined);
// Compared by label, which is what the marker shows.
const change = $derived(
  held === undefined ? undefined : textChange(labelOf(held), labelOf(value ?? '')),
);

function labelOf(option: T | ''): string {
  return options.find((each) => each.value === option)?.label ?? option;
}
</script>

<div class="grid gap-1">
  <ChangedFrom label={legend} {change} onrestore={() => (value = held === '' ? undefined : held)}>
    <fieldset
      {id}
      class="flex flex-wrap items-center gap-2"
      aria-describedby={shownUnoffered === undefined ? undefined : errorId}
    >
      <legend class="field-label required-mark mb-1">{legend}</legend>
      {#each options as option (option.value)}
        <label class="chip choice-chip">
          <input
            type="radio"
            class="sr-only"
            {name}
            value={option.value}
            required
            bind:group={value}
          >
          {option.label}
        </label>
      {/each}
      {#if shownUnoffered !== undefined}
        <UnofferedValue id={errorId} value={shownUnoffered} />
      {/if}
    </fieldset>
  </ChangedFrom>
  {#if offered.length > 0}
    <WiktionaryHas
      label={legend}
      lang="en"
      options={offered}
      {labelOf}
      isChosen={(option) => option === value}
      onchoose={(option) => (value = option)}
    />
  {/if}
</div>
