<script lang="ts">
import type { FieldKey, PartOfSpeech, VariantPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { Snippet } from 'svelte';
import { fieldDisplay, type Guidance } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import GuidanceText from '../ui/Guidance.svelte';

let {
  field,
  partOfSpeech,
  help: helpInstead,
  unread = false,
  isGroup = false,
  namedByTitle = false,
  imagesFor,
  aboveHelp,
  children,
}: {
  field: FieldKey;
  partOfSpeech: PartOfSpeech;
  // Shown in place of the field's usual help.
  help?: Guidance;
  // Whether it still holds just what Claude suggested.
  unread?: boolean;
  // Whether it has several inputs, which the label names together. It then spans the section.
  isGroup?: boolean;
  // Whether it is alone in a section whose title is its label. The label is then for screen readers
  // only, and the field spans the section.
  namedByTitle?: boolean;
  // The variant prompt whose images take a paste or drop here.
  imagesFor?: VariantPrompt;
  // Shown between the label and the help, for what the help goes on from.
  aboveHelp?: Snippet;
  // The input, which takes `inputId(field)` as its ID.
  children: Snippet<[{ labelId: string; describedBy: string | undefined }]>;
} = $props();

const { label, help: usualHelp } = $derived(fieldDisplay(field, partOfSpeech));
const help = $derived(helpInstead ?? usualHelp);
const labelId = $derived(`label-${field}`);
const helpId = $derived(`help-${field}`);
const suggestedId = $derived(`suggested-${field}`);
const describedBy = $derived(
  [help !== undefined && helpId, unread && suggestedId].filter(Boolean).join(' ') || undefined,
);
</script>

<!-- A block takes focus on a click anywhere in it, so a click is enough to aim a paste: at a variant
     prompt's images, or for any other field, at Images. -->
<div
  class={[
    'mb-3 grid gap-1 outline-none sm:row-span-3 sm:grid-rows-subgrid',
    (isGroup || namedByTitle) && 'sm:col-span-2',
  ]}
  data-image-field={imagesFor}
  tabindex="-1"
>
  <div class="flex items-center gap-2 self-end">
    {#if isGroup}
      <span id={labelId} class="field-label">{label}</span>
    {:else}
      <label id={labelId} for={inputId(field)} class={namedByTitle ? 'sr-only' : 'field-label'}>
        {label}
      </label>
    {/if}
    {#if unread}
      <span
        id={suggestedId}
        class="chip claude-tag"
        title="Claude wrote this field. Read it over, and fix what's wrong."
      >
        Suggested
      </span>
    {/if}
  </div>
  {#if aboveHelp !== undefined || help !== undefined}
    <div>
      {@render aboveHelp?.()}
      {#if help !== undefined}
        <GuidanceText guidance={help} id={helpId} />
      {/if}
    </div>
  {/if}
  <div class="space-y-2 sm:row-start-3">{@render children({ labelId, describedBy })}</div>
</div>
