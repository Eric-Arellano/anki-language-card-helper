<script lang="ts">
// *Rejected: a box of checkboxes above the rows, because each checked meaning shows twice, and
// editing its row leaves the two disagreeing.*
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card, and unchecking a line shows at once what it does.*

import { type Held, pairRows } from '@anki-hebrew/card/changed-from.ts';
import {
  combinedDefinitions,
  newFromClaude,
  rewordingSwapped,
  swappableRewording,
  swappableWording,
  withWordingSwapped,
} from '@anki-hebrew/card/meanings/claudes-wording.ts';
import {
  withLineChecked,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
} from '@anki-hebrew/card/meanings/edit-list.ts';
import {
  blankMeaning,
  currentNote,
  englishOrOffered,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type MeaningLine,
  type OfferedLine,
  prepositionLabel,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { DeckWord } from '@anki-hebrew/card/meanings/other-words.ts';
import {
  separatedLines,
  withLineSeparated,
  withLinesCombined,
} from '@anki-hebrew/card/meanings/separate-and-combine.ts';
import { tick, untrack } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import Checkbox from '../ui/Checkbox.svelte';
import LinkButton from '../ui/LinkButton.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';
import ClaudeOnMeaning from './ClaudeOnMeaning.svelte';
import MeaningRow from './MeaningRow.svelte';
import OtherWords from './OtherWords.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
  deckWords,
}: {
  meanings: MeaningLine[];
  // Marked meaning by meaning.
  held?: Held<readonly MeaningLine[]>;
  // Present for a verb, whose every meaning can take a preposition.
  prepositions: VerbPrepositions | undefined;
  // The deck's other words for any of the meanings.
  deckWords: readonly DeckWord[];
} = $props();

const rows = $derived(linesOnCard(meanings));
const offersLines = $derived(meanings.some(isOffered));

function toggle(line: OfferedLine, checked: boolean) {
  meanings = (checked ? withLineChecked : withLineOffCard)(meanings, line);
}

let list: HTMLUListElement | undefined = $state();

// “Separate” and “Combine again” each take themselves away, so the focus goes to the other one. It is
// on the line now at `index`, where the change began.
async function regroup(regrouped: MeaningLine[], index: number) {
  meanings = regrouped;
  await tick();
  list?.children[index]?.querySelector<HTMLElement>('[data-regroup]')?.focus();
}

function labelAt(index: number) {
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

// With nothing on the card, the save bar's "English meaning" links to the first checkbox.
const firstToCheck = $derived(rows.length === 0 ? meanings[0] : undefined);

// Each row's index when Anki's version was last loaded or saved, when the rows lined up with it.
const began = $derived(held && untrack(() => new Map(rows.map((row, index) => [row, index]))));

const pairing = $derived(
  held &&
    pairRows(linesOnCard(held), rows, {
      fields: (row) => [row.english, row.preposition ?? ''],
      isBlank: isBlankMeaning,
      began: (row) => began?.get(row),
    }),
);
</script>

{#snippet meaningRow(line: MeaningLine)}
  {@const index = rows.indexOf(line)}
  {@const label = labelAt(index)}
  <MeaningRow
    {label}
    {index}
    count={rows.length}
    isOnlyLine={meanings.length === 1}
    held={pairing && (pairing.was[index] ?? blankMeaning())}
    {prepositions}
    englishId={index === 0 ? inputId('meanings') : undefined}
    bind:english={line.english}
    bind:preposition={line.preposition}
    besideRemovable={!rows.every(isOffered)}
    onmove={(by) => (meanings = withLineMoved(meanings, line, by))}
    onremove={isOffered(line) ? undefined : () => (meanings = withLineOffCard(meanings, line))}
  />
{/snippet}

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<fieldset class="grid grid-cols-1 content-start gap-3">
  <!-- The section's title says as much to the eye. -->
  <legend class="sr-only">English meaning</legend>
  <ul class="grid grid-cols-1 gap-3" bind:this={list}>
    <!-- Keyed, since checking a line replaces it, and the checkbox keeps its focus. -->
    {#each meanings as line (line.key ?? line)}
      {@const combined = combinedDefinitions(meanings, line)}
      {@const otherWording = swappableWording(meanings, line)}
      {@const rewording = swappableRewording(meanings, line)}
      {@const origin = newFromClaude(meanings, line)}
      {@const note = prepositions && currentNote(line)}
      {@const separated = separatedLines(meanings, line)}
      {@const isFirst = separated[0] === line}
      <!-- Separated lines share a frame, which each draws its part of: a list around them would make
           a line anew, and lose the focus, whenever a move put it in or took it out. The frame
           reaches past the list, so its lines stay level with the others. -->
      <li
        class={[
          'grid grid-cols-1 gap-1',
          separated.length > 0 && [
            '-mx-2.25 border-x border-taupe-700 bg-white/3 px-2',
            isFirst ? 'rounded-t-lg border-t pt-2' : '-mt-3 pt-3',
            separated.at(-1) === line && 'rounded-b-lg border-b pb-2',
          ],
        ]}
      >
        {#if isFirst && line.combinedAs !== undefined}
          <p class="hint mb-1">
            Claude combined these {separated.length} as “<bdi class="break-words" lang="en"
              >{englishOrOffered(line.combinedAs)}</bdi
            >” ·
            <LinkButton
              data-regroup
              onclick={() => regroup(withLinesCombined(meanings, line), meanings.indexOf(line))}
            >
              Combine again
            </LinkButton>
          </p>
        {/if}
        <div>
          <div class="flex items-start gap-2">
            {#if isOffered(line)}
              {#snippet wording()}
                {englishOrOffered(line)}
                {#if prepositions !== undefined && !line.checked && line.preposition !== undefined}
                  <bdi
                    lang={line.preposition === 'none' ? 'en' : 'he'}
                    class={['chip px-2 py-0', line.preposition === 'none' ? 'text-sm' : 'text-lg']}
                    >{prepositionLabel(line.preposition)}</bdi
                  >
                {/if}
              {/snippet}
              <!-- As tall as the row's inputs while there is one, to sit level with them. -->
              <div class={['flex items-center', line.checked && 'h-10.5 shrink-0']} lang="en">
                <Checkbox
                  id={line === firstToCheck ? inputId('meanings') : undefined}
                  label={wording}
                  labelHidden={line.checked}
                  bind:checked={() => line.checked, (checked) => toggle(line, checked)}
                />
              </div>
            {:else if offersLines}
              <!-- Keeps a typed row in line with the checked ones. -->
              <span class="w-5 shrink-0" aria-hidden="true"></span>
            {/if}
            {#if !isOffered(line) || line.checked}
              <div class="min-w-0 grow">{@render meaningRow(line)}</div>
            {/if}
          </div>
          <!-- Present from the start, so a screen reader announces what arrives in it. Outside the
               list's gaps, so it takes no room while empty. -->
          <div aria-live="polite" class={['*:mt-1', { 'ps-7': offersLines }]}>
            {#if !isOffered(line) || line.checked}
              <OtherWords english={line.english.trim()} {deckWords} />
            {/if}
          </div>
        </div>
        {#if combined.length > 0 || (otherWording ?? rewording ?? origin ?? note) !== undefined}
          <!-- Under the English, past the checkbox. -->
          <div class={{ 'ps-7': offersLines }}>
            <ClaudeOnMeaning
              {combined}
              onseparate={() => regroup(withLineSeparated(meanings, line), meanings.indexOf(line))}
              {origin}
              {otherWording}
              onswap={() => (meanings = withWordingSwapped(meanings, line))}
              {rewording}
              onreword={() => Object.assign(line, rewordingSwapped(line))}
              {note}
            />
          </div>
        {/if}
      </li>
    {/each}
  </ul>
  {#each pairing?.removed ?? [] as { index, row, at } (index)}
    <RemovedRow
      label={labelAt(index)}
      onrestore={() => (meanings = withLineRestored(meanings, row, at))}
    >
      “<bdi lang="en">{row.english}</bdi>”
    </RemovedRow>
  {/each}
  <button
    type="button"
    class="justify-self-start text-sm"
    onclick={() => (meanings = [...meanings, blankMeaning()])}
  >
    + Another meaning
  </button>
</fieldset>
