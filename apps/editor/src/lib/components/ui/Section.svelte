<script lang="ts">
import type { Snippet } from 'svelte';

let {
  title,
  required = false,
  actions,
  children,
}: {
  title: string;
  /** Marks the title, where it stands in for the label of the section's one required input. */
  required?: boolean;
  actions?: Snippet;
  children: Snippet;
} = $props();

const id = $props.id();
</script>

<section
  aria-labelledby="{id}-title"
  class="space-y-4 rounded-xl bg-taupe-900 p-5 shadow-lg shadow-black/20 ring-1 ring-white/5"
>
  <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
    <!-- The mark stays out of the heading, which names the section. -->
    <div class={{ 'required-mark': required }}>
      <h2 id="{id}-title" class={{ inline: required }}>{title}</h2>
    </div>
    {#if actions !== undefined}
      <div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
    {/if}
  </div>
  {@render children()}
</section>
