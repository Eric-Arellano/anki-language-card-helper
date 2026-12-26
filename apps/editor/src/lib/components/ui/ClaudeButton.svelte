<script module lang="ts">
import type { Problem } from '#lib/api/http.ts';

/** Where one request to Claude stands. */
export type Asking =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'answered'; message: string }
  | ({ kind: 'failed' } & Problem);
</script>

<script lang="ts">
import ClaudeCost from './ClaudeCost.svelte';
import CopyDetails from './CopyDetails.svelte';

let {
  label,
  title,
  blocker,
  asking,
  failure,
  onclick,
}: {
  label: string;
  // What a click does, in a tooltip rather than on every card.
  title: string;
  // Why there is nothing to ask for yet, which disables the button.
  blocker: string | undefined;
  asking: Asking;
  // What Claude couldn't do, as a sentence that the reason follows.
  failure: string;
  onclick: () => void;
} = $props();

const id = $props.id();
const busy = $derived(asking.kind === 'asking');
</script>

<!-- In its section's header, so the status line stacks under the button, kept narrow. -->
<div class="flex max-w-sm flex-col items-start gap-1 sm:items-end">
  <button
    type="button"
    class="inline-flex items-center gap-2 border-violet-700 text-left bg-violet-950/40 text-violet-300 hover:bg-violet-900/50"
    disabled={blocker !== undefined || busy}
    aria-busy={busy}
    {title}
    aria-describedby="{id}-cost {id}-status"
    {onclick}
  >
    {#if busy}
      <span
        class="size-4 animate-spin rounded-full border-2 border-violet-900 border-t-violet-400"
        aria-hidden="true"
      ></span>
    {/if}
    {label}
    <ClaudeCost id="{id}-cost" />
  </button>
  <p id="{id}-status" class="hint sm:text-right" aria-live="polite">
    {#if blocker !== undefined}
      {blocker}
    {:else if asking.kind === 'asking'}
      Asking Claude…
    {:else if asking.kind === 'failed'}
      <span class="text-red-400">{failure} {asking.message}</span>
      {#if asking.details !== undefined}
        <CopyDetails details={asking.details} />
      {/if}
    {:else if asking.kind === 'answered'}
      {asking.message}
    {/if}
  </p>
</div>
