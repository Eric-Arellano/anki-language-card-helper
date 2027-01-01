<script lang="ts">
import type { FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import type { Snippet } from 'svelte';
import { fieldDisplay, type Guidance } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import GuidanceText from '../ui/Guidance.svelte';

let {
  field,
  partOfSpeech,
  help: helpInstead,
  namedByTitle = false,
  hiddenLabelStart = '',
  children,
}: {
  field: FieldKey;
  partOfSpeech: PartOfSpeech;
  // Shown in place of the field's usual help, or `null` for none.
  help?: Guidance | null;
  // Whether it is alone in a section or a `Row` whose name is its label. The label is then for screen
  // readers only.
  namedByTitle?: boolean;
  // How the label starts where the page around it already says so. It is then for screen readers only.
  hiddenLabelStart?: string;
  // The input, which takes `inputId(field)` as its ID.
  children: Snippet<[{ describedBy: string | undefined }]>;
} = $props();

const { label, help: usualHelp } = $derived(fieldDisplay(field, partOfSpeech));
const help = $derived(helpInstead === undefined ? usualHelp : (helpInstead ?? undefined));
const helpId = $derived(`help-${field}`);
const describedBy = $derived(help === undefined ? undefined : helpId);
</script>

<!-- A block takes focus on a click anywhere in it, so a click is enough to aim a paste at Images. -->
<div
  class={['grid gap-1 outline-none', !namedByTitle && 'mb-3 sm:row-span-3 sm:grid-rows-subgrid']}
  tabindex="-1"
>
  <label for={inputId(field)} class={namedByTitle ? 'sr-only' : 'field-label self-end'}>
    <span class="sr-only">{hiddenLabelStart}</span>{label.slice(hiddenLabelStart.length)}
  </label>
  {#if help !== undefined}
    <GuidanceText guidance={help} id={helpId} />
  {/if}
  <div class="space-y-2 sm:row-start-3">{@render children({ describedBy })}</div>
</div>
