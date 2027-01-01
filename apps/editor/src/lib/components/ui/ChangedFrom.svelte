<script lang="ts">
import type { Change } from '@anki-hebrew/card/note/changed-from.ts';
import type { Snippet } from 'svelte';
import LinkButton from './LinkButton.svelte';

let {
  label,
  change,
  lang,
  quoted = true,
  onrestore,
  children,
}: {
  // The input's own label, naming what Restore puts back.
  label: string;
  change: Change | undefined;
  // What it was is in, so Hebrew keeps to its own direction beside the English around it.
  lang?: 'he' | 'en';
  // Off where what it was is a count, not a value.
  quoted?: boolean;
  onrestore: () => void;
  children: Snippet;
} = $props();

const EDGE = {
  added: 'border-green-500',
  changed: 'border-sky-500',
  cleared: 'border-red-500',
} satisfies Record<Change['kind'], string>;
</script>

<!-- The edge sits in a negative margin, so marking a value never shifts the input. `grid-cols-1`
     lets what it wraps shrink below its intrinsic width, as a phone needs. -->
<div
  class={[
    'grid grid-cols-1 content-start gap-1 border-s-2 -ms-2.5 ps-2',
    change ? EDGE[change.kind] : 'border-transparent',
  ]}
>
  {@render children()}
  {#if change !== undefined}
    <p class="hint">
      {#if change.kind === 'added'}
        Added
      {:else}
        {change.kind === 'cleared' ? 'Cleared. Was' : 'Was'}
        {#if quoted}
          “<bdi class="break-words" {lang}>{change.was}</bdi>” ·
        {:else}
          {change.was}
          ·
        {/if}
        <LinkButton aria-label="Restore {label}" onclick={onrestore}>Restore</LinkButton>
      {/if}
    </p>
  {/if}
</div>
