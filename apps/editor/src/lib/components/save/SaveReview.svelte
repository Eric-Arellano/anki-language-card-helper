<script lang="ts">
import { DECK, type FieldValues, fieldKeyNamed } from '@anki-hebrew/anki/note-type.ts';
import type { OtherNoteChange } from '@anki-hebrew/card/meanings/other-notes.ts';
import { type DiffLine, fieldDiff } from '@anki-hebrew/card/note/field-diff.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { fieldLabelNamed } from '#lib/field-labels.ts';
import { cardsOfTypes } from '#lib/save-messages.ts';
import FieldLine from '../ui/FieldLine.svelte';
import CardsToMake from './CardsToMake.svelte';
import type { CardChoice } from './card-choice.svelte.ts';
import OtherNoteChanges from './OtherNoteChanges.svelte';

let {
  heldNote,
  makesDeck,
  fields,
  cardChoice,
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
  // The cards the save makes, turns off and turns on.
  cardChoice: CardChoice;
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
{#if heldNote !== undefined}
  {#if Object.keys(changes).length > 0}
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
  {/if}
  {#if cardChoice.turnedOn.length > 0}
    <p class="basis-full">Saving will turn on the {cardsOfTypes(cardChoice.turnedOn)}.</p>
  {/if}
  {#if cardChoice.turnedOff.length > 0}
    <p class="basis-full">Saving will turn off the {cardsOfTypes(cardChoice.turnedOff)}.</p>
  {/if}
{/if}
<!-- Not for a new word once outdated, since Check and add adds too, and the outdated line says what
     changed. -->
{#if heldNote !== undefined || !outdated}
  <CardsToMake word={fields.word ?? ''} isNewWord={heldNote === undefined} {cardChoice} />
{/if}
{#if makesDeck && heldNote === undefined && !outdated}
  <p class="basis-full">This is your first word, so Anki will also make a deck named “{DECK}”.</p>
{/if}
<OtherNoteChanges changes={otherNoteChanges} />
