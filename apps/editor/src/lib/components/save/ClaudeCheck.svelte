<script lang="ts">
import type { Checking } from '#lib/ai/note-check.svelte.ts';
import { FIELD_LABELS } from '#lib/field-labels.ts';
import type { LinkedInput } from '#lib/input-ids.ts';
import CopyDetails from '../ui/CopyDetails.svelte';
import FieldLine from '../ui/FieldLine.svelte';
import InputLink from '../ui/InputLink.svelte';
import Spinner from '../ui/Spinner.svelte';

let {
  checking,
  outdated,
  onlink,
}: {
  checking: Checking;
  // The note has changed since Claude was asked about it.
  outdated: boolean;
  onlink: (input: LinkedInput) => void;
} = $props();
</script>

<section
  aria-label="Claude's check"
  aria-live="polite"
  aria-busy={checking.kind === 'checking'}
  class="max-h-[30vh] basis-full overflow-y-auto border-l-2 border-violet-700 pl-3"
>
  {#if outdated && checking.kind !== 'checking'}
    <p class="text-amber-400">You changed this word after Claude checked it.</p>
  {/if}
  {#if checking.kind === 'checking'}
    <p class="hint flex items-center gap-2">
      <Spinner class="border-taupe-600 border-t-violet-400" />
      Claude is checking this word…
    </p>
  {:else if checking.kind === 'failed'}
    <p>
      <span class="text-red-400">Claude couldn't check this word. {checking.message}</span>
      {#if checking.details !== undefined}
        <CopyDetails details={checking.details} />
      {/if}
    </p>
  {:else if checking.findings.length === 0}
    <p class="text-taupe-400">Claude found no problems.</p>
  {:else}
    <p>Claude found these. Fix what you agree with:</p>
    <ul class="space-y-2">
      {#each checking.findings as { field, problem, rewrite }, index (index)}
        <li>
          <span class="font-medium"
            ><InputLink input={field} name={FIELD_LABELS[field]} {onlink} />:</span
          >
          {problem}
          {#if rewrite !== undefined}
            <span class="block">
              <span class="text-taupe-400">Try:</span>
              <FieldLine {field} line={rewrite} class="font-hebrew text-lg" />
            </span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>
