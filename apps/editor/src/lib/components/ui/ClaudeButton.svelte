<script lang="ts">
import type { Snippet } from 'svelte';
import type { ClaudeCallStatus } from '#lib/ai/claude-call.svelte.ts';
import ClaudeCost from './ClaudeCost.svelte';
import CopyDetails from './CopyDetails.svelte';
import Spinner from './Spinner.svelte';

let {
  label,
  title,
  cost,
  blocker,
  done,
  status,
  failure,
  onclick,
  align = 'end',
  beside,
}: {
  label: string;
  // What a click does, in a tooltip rather than on every card.
  title: string;
  // What a click costs, from `claude-cost.ts`.
  cost: string;
  // Why there is nothing to ask for yet, which disables the button.
  blocker: string | undefined;
  // What Claude did, like “Improved by Claude”, which the disabled button says once nothing is left.
  done?: string;
  status: ClaudeCallStatus;
  // What Claude couldn't do, as a sentence that the reason follows.
  failure: string;
  onclick: () => void;
  // Which end of its line the button is at: the end in a header.
  align?: 'start' | 'end';
  // What else the learner can click, on the button's line.
  beside?: Snippet;
} = $props();

const id = $props.id();
const busy = $derived(status.kind === 'asking');
const isDone = $derived(done !== undefined && !busy);
</script>

<!-- The status line stacks under the button, kept narrow, since the button is often in a header. -->
<div class={['flex flex-col items-start gap-1', align === 'end' && 'max-w-sm sm:items-end']}>
  <div class="flex flex-wrap gap-2">
    <button
      type="button"
      class="inline-flex items-center gap-2 border-violet-700 text-left bg-violet-950/40 text-violet-300 hover:bg-violet-900/50"
      disabled={isDone || blocker !== undefined || busy}
      aria-busy={busy}
      title={isDone ? undefined : title}
      aria-describedby={isDone ? undefined : `${id}-cost ${id}-status`}
      {onclick}
    >
      {#if busy}
        <Spinner class="border-violet-900 border-t-violet-400" />
      {/if}
      {#if isDone}
        ✓ {done}
      {:else}
        {label}
        <ClaudeCost id="{id}-cost" {cost} />
      {/if}
    </button>
    {@render beside?.()}
  </div>
  <p id="{id}-status" class={['hint', align === 'end' && 'sm:text-right']} aria-live="polite">
    {#if isDone}
      <!-- The button already shows this, but a screen reader wouldn't announce its new label. -->
      <span class="sr-only">{done}</span>
    {:else if busy}
      Asking Claude…
    {:else if blocker !== undefined}
      {blocker}
    {:else if status.kind === 'failed'}
      <span class="text-red-400">{failure} {status.message}</span>
      {#if status.details !== undefined}
        <CopyDetails details={status.details} />
      {/if}
    {:else if status.kind === 'answered'}
      {status.message}
    {/if}
  </p>
</div>
