<script lang="ts">
import { HELP_PAGE_URL } from '#lib/site.ts';
import NewTabLink from './NewTabLink.svelte';

let {
  details,
}: {
  // What went wrong in a developer's words, for the learner to paste into a report.
  details: string;
} = $props();

let copying: 'idle' | 'copied' | 'refused' = $state('idle');

async function copy() {
  try {
    await navigator.clipboard.writeText(details);
    copying = 'copied';
  } catch {
    copying = 'refused';
  }
}
</script>

<!-- Shown instead when the clipboard is refused, so the details can still be selected and copied.
     On a line of their own, last in a flex row, so they never squeeze the message. -->
{#if copying === 'refused'}
  <code
    class="order-last block basis-full rounded bg-taupe-950/60 px-2 py-1 text-sm break-words select-all"
    >{details}</code
  >
{:else}
  <!-- Its own color, since a hint around it would grey it out as if disabled. -->
  <button type="button" class="shrink-0 text-sm text-taupe-100" onclick={copy}>
    {copying === 'copied' ? 'Copied' : 'Copy details'}
  </button>
{/if}
<!-- The help page says how to report the problem, so the link goes wherever the details do. -->
<NewTabLink class="link shrink-0 text-sm" href={HELP_PAGE_URL}>Get help</NewTabLink>
