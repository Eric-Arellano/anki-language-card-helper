<script lang="ts">
import type { Snippet } from 'svelte';
import type { Guidance } from '#lib/field-help.ts';
import QuotedText from './QuotedText.svelte';

let {
  guidance,
  id,
  more,
}: {
  guidance: Guidance;
  // The summary's, for a field to be described by.
  id?: string;
  // Shown in the fold, under the example.
  more?: Snippet;
} = $props();
</script>

<div class="hint space-y-1">
  <p {id}><QuotedText text={guidance.summary} /></p>
  {#if guidance.example !== undefined}
    <details>
      <summary class="cursor-pointer">For example</summary>
      <p class="mt-1"><QuotedText text={guidance.example} /></p>
      {#if more !== undefined}
        <p class="mt-1">{@render more()}</p>
      {/if}
    </details>
  {/if}
</div>
