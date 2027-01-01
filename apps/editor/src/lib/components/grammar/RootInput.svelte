<script lang="ts">
import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import { inputId } from '#lib/input-ids.ts';
import TextInput from '../ui/TextInput.svelte';
import type { NoneOfThese } from '../ui/WiktionaryHas.svelte';

let {
  root = $bindable(),
  held,
  choices,
  none,
}: {
  root: string;
  held: string | undefined;
  choices: readonly string[] | undefined;
  none: NoneOfThese;
} = $props();

const formattedRoot = $derived(formatRoot(root));
</script>

<div class="grid content-start gap-1">
  <TextInput
    id={inputId('root')}
    label="Root, like דבר or ד.ב.ר"
    lang="he"
    required={false}
    {choices}
    {none}
    {held}
    bind:value={root}
  />
  {#if root.trim() !== ''}
    <p class="hint" aria-live="polite">
      {#if formattedRoot === undefined}
        Type only the root's Hebrew letters, without niqqud.
      {:else}
        Saved as <bdi lang="he">{formattedRoot}</bdi>.
      {/if}
    </p>
  {/if}
</div>
