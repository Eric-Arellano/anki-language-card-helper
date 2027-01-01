<script lang="ts">
import { englishSpellings } from '@anki-hebrew/card/entry/english-word.ts';
import {
  type ExistingNote,
  type ExistingNotes,
  findExistingNotes,
  findNotesMeaning,
} from '#lib/anki/existing-notes.ts';
import { openNote } from '#lib/anki/notes.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { readOnlyAnki } from '#lib/api/anki/reads.ts';
import { describeError, type Problem } from '#lib/problem.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';
import ConfirmReplace from '../ui/ConfirmReplace.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import FieldLine from '../ui/FieldLine.svelte';

let {
  words,
  english,
  root,
  ownNoteId,
  replacesDraft,
  onopen,
}: {
  // The word as typed, and once a dictionary entry is picked, its title too, which finds old notes
  // that hold a verb's past tense rather than its infinitive.
  words: string[];
  // The word while it is English, which finds the notes that mean it.
  english: string | undefined;
  // As `formatRoot` writes it, so the deck's word family shows up: למד finds תלמיד.
  root: string | undefined;
  // The word's own note once Anki holds it, left out of the list, where it would report itself as
  // already in the deck.
  ownNoteId: number | undefined;
  // Whether opening a note would lose something typed, so it asks first.
  replacesDraft: boolean;
  onopen: (note: LoadedNote) => void;
} = $props();

const searchedWords = $derived(words.map((word) => word.trim()).filter((word) => word !== ''));
const search = searchAfterTyping(
  () => {
    if (english !== undefined) return { english };
    // A root alone searches nothing, since `findExistingNotes` needs a word.
    return searchedWords.length === 0 ? undefined : { words: searchedWords, root };
  },
  async (query) =>
    withoutOwnNote(
      query.english === undefined
        ? await findExistingNotes(readOnlyAnki, query.words, query.root)
        : await findNotesMeaning(readOnlyAnki, englishSpellings(query.english)),
    ),
);
// Starts again whenever `replacesDraft` changes, as `StartNewWord`'s question does.
let confirming = $derived.by((): ExistingNote | undefined => {
  void replacesDraft;
  return undefined;
});
let opening = $state(false);
let openFailure: Problem | undefined = $state.raw();

function withoutOwnNote(notes: ExistingNotes): ExistingNotes {
  function isOther(note: ExistingNote) {
    return note.noteId !== ownNoteId;
  }
  return {
    exactMatches: notes.exactMatches.filter(isOther),
    sameRootMatches: notes.sameRootMatches.filter(isOther),
    relatedMatches: notes.relatedMatches.filter(isOther),
  };
}

const exactLabel = $derived.by(() => {
  if (english !== undefined) {
    return ownNoteId === undefined
      ? `Already in your deck for “${english}”: edit it instead?`
      : `Also in your deck for “${english}”`;
  }
  return ownNoteId === undefined
    ? 'Already in your deck: edit it instead?'
    : 'Also in your deck with this spelling';
});

function foundNone(notes: ExistingNotes): boolean {
  return Object.values(notes).every((list) => list.length === 0);
}

function displayed(note: ExistingNote): string {
  return note.wordPointed || note.word;
}

function askToOpen(note: ExistingNote) {
  openFailure = undefined;
  if (replacesDraft) confirming = note;
  else open(note);
}

async function open(note: ExistingNote) {
  confirming = undefined;
  opening = true;
  try {
    onopen(await openNote(readOnlyAnki, note.noteId));
  } catch (error) {
    openFailure = describeError(error);
  } finally {
    opening = false;
  }
}
</script>

<!-- Laid out like the dictionary's choices below it, since both are a choice of where the note
     starts: from one already in the deck, or from a dictionary entry. -->
{#snippet noteList(label: string, notes: ExistingNote[], labelHebrew?: string)}
  {#if notes.length > 0}
    <p class="mb-2 font-medium">
      {label}
      {#if labelHebrew !== undefined}
        <bdi lang="he">{labelHebrew}</bdi>
      {/if}
    </p>
    <ul class="grid gap-2 sm:grid-cols-2">
      {#each notes as note (note.noteId)}
        <li class="grid">
          <button
            type="button"
            class="grid gap-1 rounded-lg px-4 py-2 text-start"
            disabled={opening}
            onclick={() => askToOpen(note)}
          >
            <span class="flex flex-wrap items-baseline gap-x-3">
              <span class="text-2xl" lang="he" dir="rtl">{displayed(note)}</span>
              {#if note.partOfSpeech !== ''}
                <span class="text-sm text-taupe-400">{note.partOfSpeech}</span>
              {/if}
              <span class="ms-auto text-sm font-medium text-sky-400">Edit</span>
            </span>
            {#if note.meanings.length > 0}
              <span class="line-clamp-2 text-sm">
                {#each note.meanings as line, index (index)}
                  <FieldLine field="meanings" {line} class="me-2" />
                {/each}
              </span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<section aria-label="Already in the deck">
  {#if search.current !== undefined}
    <!-- Silent while searching and while typing goes on, since Wiktionary's lookup below shows
         the same wait. -->
    {#await search.current then notes}
      {#if notes !== undefined && foundNone(notes)}
        <!-- Once the word is in the deck, this found only its own note. English can't say so, since the
             deck may hold the word under another meaning. -->
        {#if ownNoteId === undefined && english === undefined}
          <p class="text-sm text-taupe-400">Not in the deck yet.</p>
        {/if}
      {:else if notes !== undefined}
        {@const found = notes.exactMatches.length > 0}
        <div class="space-y-3">
          {@render noteList(exactLabel, notes.exactMatches)}
          <!-- Its own list, since nothing in the word itself says why תלמיד is here for למד. -->
          {@render noteList('Same root', notes.sameRootMatches, root)}
          {@render noteList(
            found ? 'Related words' : 'Related words in your deck',
            notes.relatedMatches,
          )}
          {#if confirming !== undefined}
            {@const note = confirming}
            <ConfirmReplace
              confirmLabel="Replace and edit"
              onconfirm={() => open(note)}
              oncancel={() => (confirming = undefined)}
            >
              {#snippet action()}
                Editing <bdi lang="he">{displayed(note)}</bdi>
              {/snippet}
            </ConfirmReplace>
          {/if}
          {#if openFailure !== undefined}
            <ErrorMessage problem={openFailure} />
          {/if}
        </div>
      {/if}
    {:catch error}
      <ErrorMessage
        lead="The card helper couldn't search your deck for this word."
        problem={describeError(error)}
      />
    {/await}
  {/if}
</section>
