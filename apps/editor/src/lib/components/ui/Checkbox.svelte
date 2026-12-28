<script lang="ts">
import type { Snippet } from 'svelte';

let {
  id,
  label,
  labelHidden = false,
  describedBy,
  checked = $bindable(),
}: {
  id?: string;
  /** Markup, where the label is more than words. */
  label: string | Snippet;
  /** Leaves the words to screen readers, where an input beside the box already shows them. */
  labelHidden?: boolean;
  /** The id of what a screen reader reads after the label. */
  describedBy?: string;
  checked: boolean;
} = $props();
</script>

<!-- The native input stays, for the keyboard and screen readers, but draws only the box; the check
     mark is drawn over it. -->
<!-- biome-ignore lint/a11y/noLabelWithoutControl: The input is inside, and Biome can't read a label that's a snippet. -->
<label class="flex w-fit cursor-pointer items-center gap-2">
  <span class="relative grid shrink-0 place-items-center">
    <input
      {id}
      type="checkbox"
      aria-describedby={describedBy}
      class="peer size-5 cursor-pointer appearance-none rounded border-2 border-taupe-500 bg-taupe-950 p-0 hover:border-taupe-400 checked:border-sky-700 checked:bg-sky-700 checked:hover:border-sky-600 checked:hover:bg-sky-600"
      bind:checked
    >
    <svg
      class="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M3 8.5 6.5 12 13 4.5" />
    </svg>
  </span>
  <span class={{ 'sr-only': labelHidden }}>
    {#if typeof label === 'string'}
      {label}
    {:else}
      {@render label()}
    {/if}
  </span>
</label>
