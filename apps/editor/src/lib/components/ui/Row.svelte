<script lang="ts">
import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

let {
  name,
  children,
  ...attributes
}: {
  name: string;
  children: Snippet;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> = $props();
</script>

<!-- One part of a section, ruled off from the row above it. -->
<div
  class="@container border-t border-taupe-800 py-3.5 outline-none first:border-t-0 first:pt-0 last:pb-0"
  {...attributes}
>
  <div class="grid grid-cols-1 items-start gap-x-4 gap-y-2 @lg:grid-cols-[8rem_minmax(0,1fr)]">
    <!-- Level with the first line of a `FileSlot`. A part that starts with buttons or text pads itself to
         match. -->
    <span class="@lg:pt-2">{name}</span>
    {@render children()}
  </div>
</div>
