<script lang="ts">
import type { Snippet } from 'svelte';
import type { HTMLInputAttributes } from 'svelte/elements';

let {
  pickerLabel,
  dropLandsHere,
  children,
  ...picker
}: {
  pickerLabel: string;
  // Lights the slot up while what is dragged would land in it.
  dropLandsHere: boolean;
  // What the slot takes, and how.
  children: Snippet;
} & Pick<HTMLInputAttributes, 'accept' | 'multiple' | 'onchange'> = $props();
</script>

<div
  class={[
    'inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-dashed py-1 ps-3 pe-1 text-sm text-taupe-300',
    dropLandsHere ? 'border-sky-400 bg-sky-950/40' : 'border-taupe-600 bg-taupe-950',
  ]}
>
  {@render children()}
  <label class="has-focus-visible:ring-2">
    {pickerLabel}
    <input class="sr-only" type="file" {...picker}>
  </label>
</div>
