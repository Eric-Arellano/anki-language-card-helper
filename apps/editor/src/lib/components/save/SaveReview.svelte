<script lang="ts">
import type { CardType } from '@anki-hebrew/anki/card-types.ts';
import { DECK, type FieldValues, fieldKeyNamed } from '@anki-hebrew/anki/note-type.ts';
import { type DiffLine, fieldDiff } from '@anki-hebrew/card/field-diff.ts';
import type { OtherNoteChange } from '@anki-hebrew/card/meanings/other-notes.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import { cardsNamed } from '#lib/save-messages.ts';
import FieldLine from '../ui/FieldLine.svelte';
import OtherNoteChanges from './OtherNoteChanges.svelte';

let {
  heldNote,
  makesDeck,
  fields,
  cardsToStudy,
  changes,
  otherNoteChanges,
  reopenedBecause,
  outdated,
}: {
  // The note being edited, or `undefined` for a new one.
  heldNote: LoadedNote | undefined;
  // Whether adding the word also makes the deck.
  makesDeck: boolean;
  // The note as the save will leave it.
  fields: FieldValues;
  // The cards the save makes, except those of a type the learner turned off.
  cardsToStudy: readonly CardType[];
  // What the save writes over `heldNote`, keyed by Anki field name.
  changes: Readonly<Record<string, string>>;
  // The other words that name the wrong words after the save.
  otherNoteChanges: readonly OtherNoteChange[];
  // Why the review is open again, though the learner confirmed it.
  reopenedBecause: string | undefined;
  // The note has changed since Claude was asked about it.
  outdated: boolean;
} = $props();
</script>

<!-- One side of a field's change, with the lines that stay the same dimmed. -->
{#snippet changeRow(
  side: 'Before' | 'After' | 'Added' | 'Removed',
  name: string,
  lines: readonly DiffLine[],
)}
  <dd
    class={[
      'mt-1 flex gap-2 rounded px-2 py-1',
      side === 'Before' || side === 'Removed' ? 'bg-red-950/40' : 'bg-green-950/40',
    ]}
  >
    <!-- Wide enough for the longest label, so Before and After line up. -->
    <span class="w-20 shrink-0 text-taupe-400">{side}:</span>
    <div class="min-w-0">
      {#each lines as { runs, changed }, index (index)}
        <FieldLine
          field={fieldKeyNamed(name)}
          line={runs}
          class={['block break-words', !changed && 'text-taupe-400']}
        />
      {/each}
    </div>
  </dd>
{/snippet}

{#if reopenedBecause !== undefined}
  <p role="alert" class="basis-full text-amber-400">{reopenedBecause}</p>
{/if}
{#if heldNote === undefined}
  <!-- Not once outdated, since Check and add adds too, and the outdated line says what changed. -->
  {#if !outdated}
    <p class="basis-full">
      Adding <bdi lang="he">{fields.word}</bdi> will make {cardsNamed(cardsToStudy)}.
    </p>
    {#if makesDeck}
      <p class="basis-full">
        This is your first word, so Anki will also make a deck named “{DECK}”.
      </p>
    {/if}
  {/if}
{:else}
  <p class="basis-full">Saving will change these fields in Anki:</p>
  <dl class="max-h-[40vh] basis-full space-y-3 overflow-y-auto">
    {#each Object.entries(changes) as [name, after] (name)}
      {@const before = heldNote.fields[name] ?? ''}
      {@const diff = fieldDiff(name, before, after)}
      <div>
        <dt class="font-medium">{fieldLabelNamed(name)}</dt>
        {#if diff.kind === 'formattingOnly'}
          <dd class="mt-1 text-taupe-400">Only the formatting will change, not the words.</dd>
        {:else}
          {#if before !== ''}
            {@render changeRow(after === '' ? 'Removed' : 'Before', name, diff.before)}
          {/if}
          {#if after !== ''}
            {@render changeRow(before === '' ? 'Added' : 'After', name, diff.after)}
          {/if}
        {/if}
      </div>
    {/each}
  </dl>
  {#if cardsToStudy.length > 0}
    <p class="basis-full">Saving will also make {cardsNamed(cardsToStudy)}.</p>
  {/if}
{/if}
<OtherNoteChanges changes={otherNoteChanges} />
