<script lang="ts">
// The rows are the meanings on the card, and the offers under them are the rest, so that where a
// meaning is says whether the card teaches it.
// *Rejected: one list with a checkbox on each meaning offered, because a typed meaning has none, and
// the learner can't tell at a glance what is on the card.*
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card.*

import {
  combinedDefinitions,
  newFromClaude,
  rewordingSwapped,
  swappableDefinitionWording,
  swappableRewording,
  withDefinitionWordingSwapped,
} from '@anki-hebrew/card/meanings/claudes-wording.ts';
import {
  withLineAdded,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
} from '@anki-hebrew/card/meanings/edit-list.ts';
import {
  blankMeaning,
  currentNote,
  englishOrOffered,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type Meaning,
  type MeaningLine,
  type OfferedLine,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { DeckWord } from '@anki-hebrew/card/meanings/other-words.ts';
import {
  separatedLines,
  withLineSeparated,
  withLinesCombined,
} from '@anki-hebrew/card/meanings/separate-and-combine.ts';
import { type Held, pairRows } from '@anki-hebrew/card/note/changed-from.ts';
import { type Snippet, tick, untrack } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import LinkButton from '../ui/LinkButton.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';
import ClaudeOnMeaning from './ClaudeOnMeaning.svelte';
import MeaningRow from './MeaningRow.svelte';
import OfferedMeanings from './OfferedMeanings.svelte';
import OtherWords from './OtherWords.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
  deckWords,
  help,
}: {
  meanings: MeaningLine[];
  // Marked meaning by meaning.
  held?: Held<readonly MeaningLine[]>;
  // Present for a verb, whose every meaning can take a preposition.
  prepositions: VerbPrepositions | undefined;
  // The deck's other words for any of the meanings.
  deckWords: readonly DeckWord[];
  // About filling in the rows, so it goes above the offers.
  help?: Snippet;
} = $props();

const rows = $derived(linesOnCard(meanings));
const offers = $derived(
  meanings.filter((line): line is OfferedLine => isOffered(line) && line.onCard === 'no'),
);

let list: HTMLUListElement | undefined = $state();
let offerList: HTMLUListElement | undefined = $state();

// A meaning leaves the list that its button was in, so the focus goes to the next offer to add, or to
// the meaning itself after the last one. Without scrolling, since the learner is looking at the offers.
async function add(line: OfferedLine) {
  const index = offers.indexOf(line);
  meanings = withLineAdded(meanings, line);
  await tick();
  const added = rows.findIndex(({ key }) => key === line.key);
  const next =
    offerList?.children[Math.min(index, offers.length - 1)]?.querySelector('button') ??
    list?.children[added]?.querySelector('input');
  next?.focus({ preventScroll: true });
}

// To the button that adds the meaning back, if it has one.
async function remove(line: MeaningLine) {
  meanings = withLineOffCard(meanings, line);
  if (!isOffered(line)) return;
  await tick();
  const index = offers.findIndex(({ key }) => key === line.key);
  offerList?.children[index]?.querySelector('button')?.focus({ preventScroll: true });
}

// “Separate” and “Combine again” each take themselves away, so the focus goes to the other one. It is
// on the line that `key` names, or on the first separated from that line.
async function regroup(regrouped: MeaningLine[], key: string | undefined) {
  meanings = regrouped;
  await tick();
  const index = rows.findIndex((row) => (row.combinedAs?.key ?? row.key) === key);
  list?.children[index]?.querySelector<HTMLElement>('[data-regroup]')?.focus();
}

// “Restore” already offers the wording that Anki holds.
function unlessHeld<Wording extends Meaning>(
  wording: Wording | undefined,
  was: Held<Meaning>,
): Wording | undefined {
  return wording !== undefined && was !== undefined && holdsEnglish(was, wording.english)
    ? undefined
    : wording;
}

// By swapping the wordings where that gives Anki's back, so that Claude's is still offered after.
function restoreEnglish(line: MeaningLine, was: Held<Meaning>) {
  const english = was?.english ?? '';
  function isHeld(wording: Meaning | undefined) {
    return wording !== undefined && holdsEnglish(wording, english);
  }
  if (isHeld(swappableDefinitionWording(meanings, line))) {
    meanings = withDefinitionWordingSwapped(meanings, line);
  } else if (isHeld(swappableRewording(meanings, line))) {
    Object.assign(line, rewordingSwapped(line));
  } else {
    line.english = english;
  }
}

function labelAt(index: number) {
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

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

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<fieldset class="grid grid-cols-1 content-start gap-3">
  <!-- The section's title says as much to the eye. -->
  <legend class="sr-only">English meaning</legend>
  <ul class="grid grid-cols-1 gap-3" bind:this={list}>
    <!-- Keyed, since adding or moving a line replaces it, and its row keeps its focus. -->
    {#each rows as line, index (line.key ?? line)}
      {@const label = labelAt(index)}
      {@const was = pairing && (pairing.was[index] ?? blankMeaning())}
      {@const combined = combinedDefinitions(meanings, line)}
      {@const definitionWording = unlessHeld(swappableDefinitionWording(meanings, line), was)}
      {@const rewording = unlessHeld(swappableRewording(meanings, line), was)}
      <!-- On a saved word, the row is marked as added, and it was the learner who added it. -->
      {@const origin = held === undefined ? newFromClaude(meanings, line) : undefined}
      {@const note = prepositions && currentNote(line)}
      {@const separated = separatedLines(rows, line)}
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
            Claude combined these as “<bdi class="break-words" lang="en"
              >{englishOrOffered(line.combinedAs)}</bdi
            >” ·
            <LinkButton
              data-regroup
              onclick={() => regroup(withLinesCombined(meanings, line), line.combinedAs?.key)}
            >
              Combine again
            </LinkButton>
          </p>
        {/if}
        <div>
          <MeaningRow
            {label}
            {index}
            count={rows.length}
            held={was}
            {prepositions}
            englishId={index === 0 ? inputId('meanings') : undefined}
            bind:english={line.english}
            bind:preposition={line.preposition}
            onrestore={() => restoreEnglish(line, was)}
            onmove={(by) => (meanings = withLineMoved(meanings, line, by))}
            removal={rows.length === 1 && !isOffered(line) ? 'clear' : 'remove'}
            onremove={() => remove(line)}
          />
          <!-- Present from the start, so a screen reader announces what arrives in it. Outside the
               list's gaps, so it takes no room while empty. -->
          <div aria-live="polite" class="*:mt-1">
            <OtherWords english={line.english.trim()} {deckWords} />
          </div>
        </div>
        {#if combined.length > 0 ||
          (definitionWording ?? rewording ?? origin ?? note) !== undefined}
          <ClaudeOnMeaning
            {combined}
            onseparate={() => regroup(withLineSeparated(meanings, line), line.key)}
            {origin}
            {definitionWording}
            onswap={() => (meanings = withDefinitionWordingSwapped(meanings, line))}
            {rewording}
            onreword={() => Object.assign(line, rewordingSwapped(line))}
            {note}
          />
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
  {@render help?.()}
  {#if offers.length > 0}
    <OfferedMeanings
      {offers}
      {meanings}
      showsPrepositions={prepositions !== undefined}
      bind:list={offerList}
      onadd={add}
    />
  {/if}
</fieldset>
