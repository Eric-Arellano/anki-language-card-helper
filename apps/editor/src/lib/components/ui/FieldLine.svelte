<script lang="ts">
import type { TextRun } from '@anki-hebrew/anki/field-lines.ts';
import { ENGLISH_FIELDS, type FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { ClassValue } from 'svelte/elements';

let {
  field,
  line,
  class: className,
}: {
  // Which field `line` is from, which says what direction it reads in.
  field: FieldKey | undefined;
  line: string | readonly TextRun[];
  class?: ClassValue;
} = $props();

const runs = $derived(typeof line === 'string' ? [{ text: line, bold: false }] : line);

// Spaced in a value, since the markup's own whitespace around it collapses or trims away.
const SEPARATOR = ' — ';

/** The runs on each side of an example's separator. */
function sidesOf(example: readonly TextRun[]): TextRun[][] {
  return example.reduce<TextRun[][]>(
    (sides, { text, bold }) => {
      const [first = '', ...rest] = text.split(/ [-–—] /);
      return [
        ...sides.slice(0, -1),
        [...(sides.at(-1) ?? []), { text: first, bold }],
        ...rest.map((side) => [{ text: side, bold }]),
      ];
    },
    [[]],
  );
}
</script>

{#snippet text(shown: readonly TextRun[])}
  {#each shown as run, index (index)}
    {#if run.bold}
      <b>{run.text}</b>
    {:else}
      {run.text}
    {/if}
  {/each}
{/snippet}

<!-- Isolated, so a Hebrew word at the end of one line never pulls in what follows it. -->
{#if field === 'examples'}
  <!-- Each side of an example's ` — ` isolated, so its English stays after its Hebrew. -->
  <bdi dir="ltr" class={className}>
    {#each sidesOf(runs) as side, index (index)}
      {#if index > 0}
        {SEPARATOR}
      {/if}
      <bdi>{@render text(side)}</bdi>
    {/each}
  </bdi>
{:else}
  <bdi dir={field !== undefined && ENGLISH_FIELDS.has(field) ? 'ltr' : 'auto'} class={className}>
    {@render text(runs)}
  </bdi>
{/if}
