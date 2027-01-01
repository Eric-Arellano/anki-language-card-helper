<script lang="ts">
import { cardsAddedBy, type OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { FIELDS, fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
} from '@anki-hebrew/card/draft.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { sameEnglishAs } from '@anki-hebrew/card/meanings/other-words.ts';
import { isRareWord } from '@anki-hebrew/card/meanings/rare-senses.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import { draftFromNote, type UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import { noteToSave } from '@anki-hebrew/card/note/to-note.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { untrack } from 'svelte';
import { openNote } from '#lib/anki/notes.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { readOnlyAnki } from '#lib/api/anki/reads.ts';
import { keepWordInProgress, type WordInProgress } from '#lib/api/draft.ts';
import BetterCardsSection from './BetterCardsSection.svelte';
import DictionaryCredit from './DictionaryCredit.svelte';
import { createOptionalFields } from './fields/optional-fields.svelte.ts';
import ReadingHint from './fields/ReadingHint.svelte';
import { createReadingHint } from './fields/reading-hint.svelte.ts';
import TrickyForms from './fields/TrickyForms.svelte';
import { createTrickyForms } from './fields/tricky-forms.svelte.ts';
import GrammarSection from './grammar/GrammarSection.svelte';
import { createGrammarFields } from './grammar/grammar-fields.svelte.ts';
import { createAnkiSetup } from './header/anki-setup.svelte.ts';
import Header from './header/Header.svelte';
import { createDeckWords } from './meanings/deck-words.svelte.ts';
import MeaningsSection from './meanings/MeaningsSection.svelte';
import { createCardChoice } from './save/card-choice.svelte.ts';
import { draftBlocker } from './save/draft-blocker.ts';
import { createHeldCards } from './save/held-cards.svelte.ts';
import SaveBar from './save/SaveBar.svelte';
import { fieldsToReview } from './save/saving.svelte.ts';
import WordSection from './word/WordSection.svelte';
import { createWordLookup } from './word/word-lookup.svelte.ts';

let {
  openedNote,
  restoredWord,
  claude,
  cardTypesOffForNewWords,
  onclaudeoff,
  onclaudeon,
  onsettings,
  onnextcard,
  onopennote,
}: {
  // The note this editor opened with, or `undefined` for a new word. Once that word is added,
  // `inAnki` holds its note and this stays `undefined`. Read once, since the page remounts the
  // editor for each card.
  openedNote?: LoadedNote;
  // What the last window left unfinished of `openedNote`, or of a new word. Read once too.
  restoredWord?: Omit<WordInProgress, 'note'>;
  claude: ClaudeAccess;
  cardTypesOffForNewWords: readonly OptionalCardType[];
  // Called when a reply says Claude can no longer answer, such as at a spend limit.
  onclaudeoff: (access: ClaudeAccess) => void;
  // Called when the learner says Claude can answer again.
  onclaudeon: () => void;
  onsettings: () => void;
  onnextcard: () => void;
  onopennote: (note: LoadedNote) => void;
} = $props();

type InAnki = { note: LoadedNote; draft: CardDraft };

function readOpenedNote(): { opened: InAnki | undefined; unoffered: UnofferedValues } {
  if (openedNote === undefined) return { opened: undefined, unoffered: {} };
  const { unoffered, ...draft } = draftFromNote(openedNote.fields);
  return { opened: { note: openedNote, draft }, unoffered };
}

const { opened, unoffered } = readOpenedNote();
const blankDraft = emptyCardDraft();
const start = untrack(() => restoredWord?.draft) ?? opened?.draft ?? blankDraft;
const editedWord = opened && (opened.draft.inputs.wordPointed || opened.draft.inputs.word);
const pageTitle = `${editedWord === undefined ? 'New word' : `Editing ${editedWord}`} · Hebrew card helper`;
// The note as Anki last answered with it, and the draft it was made from: as loaded, then as each
// add or save left it. `undefined` until a new word is added.
let inAnki: InAnki | undefined = $state.raw(opened);
// A state proxy never writes back to `start`, so it stays what the editor began with.
const draft: CardDraft = $state(start);
// What each change is marked against.
const held: Held<CardDraft> = $derived(inAnki?.draft);
const lookup = createWordLookup({
  draft,
  restoredPick: untrack(() => restoredWord?.picked),
  isInAnki: () => inAnki !== undefined,
});
// What everything but the lookup goes by, since the word typed may be English.
const word = $derived(hebrewWord(draft.inputs));
const optionalFields = createOptionalFields({ draft, inAnki: opened?.draft });
const trickyFormsState = createTrickyForms({ draft, held: () => held, anki: readOnlyAnki });
const grammarFields = createGrammarFields({ draft, lookup, isInAnki: () => inAnki !== undefined });
const ankiSetup = createAnkiSetup();

// What the save bar reviews and saves. Each edit makes another rather than changing this one, so a
// save under way still writes only what was reviewed.
const wordToSave = $derived.by(() => {
  const copy = copyDraft(draft);
  return { draft: copy, ...noteToSave(copy, inAnki?.note.fields) };
});
const pickedEntry = $derived(lookup.picked?.entry);
const meanings = $derived(filledMeanings(draft.inputs.meanings).map(({ english }) => english));
const deckWords = createDeckWords({
  anki: readOnlyAnki,
  word: () => draft.inputs.wordPointed.trim() || word.trim(),
  meanings: () => meanings,
  ownWords: () => lookup.deckWords,
  ownNoteId: () => inAnki?.note.noteId,
  heldMeaningsHtml: () => inAnki?.note.fields[FIELDS.meanings.name] ?? '',
});
// Looked up apart from `lookup.answer`, which stops once an entry is picked.
const readingHint = createReadingHint({
  draft,
  held: () => held,
  spelledWord: () => {
    const { partOfSpeech, wordPointed } = draft.inputs;
    if (partOfSpeech === undefined || word.trim() === '') return undefined;
    return { word: word.trim(), wordPointed, partOfSpeech, meanings };
  },
  isNewWord: untrack(() => openedNote) === undefined,
});
const heldCards = createHeldCards(() => inAnki?.note);
const cardChoice = createCardChoice({
  word: () => draft.inputs.word,
  heldNote: () => inAnki?.note,
  heldCards: () => heldCards.current,
  cardsMade: () =>
    cardsAddedBy(
      fromAnkiFields(inAnki?.note.fields ?? {}),
      fromAnkiFields(fieldsToReview(wordToSave)),
    ),
  cardTypesOffForNewWords: () => cardTypesOffForNewWords,
  isRareWord: () => pickedEntry !== undefined && isRareWord(pickedEntry.definitions),
  sameEnglish: () => sameEnglishAs(meanings, deckWords.others),
});
// A new word's spelling alone is cheap to type again, but one retyped in a note is an edit.
const replacesDraft = $derived(
  inAnki === undefined
    ? changedBeyondWord(blankDraft, draft)
    : hasChanged(inAnki.draft, draft) || cardChoice.hasChanges,
);
// Not while Anki has a problem, since the header then says what to do first.
const isFirstWord = $derived(
  openedNote === undefined &&
    !ankiSetup.current.hasAddedWord &&
    ankiSetup.current.problem === undefined,
);
const claudeReady = $derived(claude.kind === 'ready');
// What closing the window would lose, or `undefined` once Anki holds it all.
const wordInProgress: WordInProgress | undefined = $derived(
  hasChanged(inAnki?.draft ?? blankDraft, draft)
    ? { note: inAnki?.note, draft: wordToSave.draft, picked: lookup.picked }
    : undefined,
);

function saved(note: LoadedNote, savedDraft: CardDraft) {
  inAnki = { note, draft: savedDraft };
}

async function loadAgain() {
  if (inAnki !== undefined) onopennote(await openNote(readOnlyAnki, inAnki.note.noteId));
}

// This runs as a new word starts too, which drops the one the learner left unfinished.
$effect(() => keepWordInProgress(wordInProgress));
</script>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<!-- No bottom padding, so the sticky save bar comes to rest on the window's edge. -->
<main class="mx-auto max-w-240 space-y-6 px-4 pt-4">
  <Header
    word={draft.inputs.wordPointed.trim() === '' ? word : draft.inputs.wordPointed}
    {meanings}
    editing={editedWord !== undefined}
    canStartOver={editedWord !== undefined || restoredWord !== undefined}
    {replacesDraft}
    {claude}
    {onclaudeon}
    {onsettings}
    setupProblem={ankiSetup.current.problem}
    onrecheck={ankiSetup.check}
    {onnextcard}
  />

  <!-- The word comes first, because it is all the lookups need, and picking a dictionary entry
       chooses the part of speech, which decides what the meanings and grammar below ask for. -->
  <WordSection
    bind:inputs={draft.inputs}
    {lookup}
    held={held?.inputs}
    unofferedPartOfSpeech={unoffered.partOfSpeech}
    ownNoteId={inAnki?.note.noteId}
    takesFocus={openedNote === undefined}
    {isFirstWord}
    {replacesDraft}
    {onopennote}
  />

  <MeaningsSection
    {word}
    wordPointed={draft.inputs.wordPointed}
    partOfSpeech={draft.inputs.partOfSpeech}
    bind:meanings={draft.inputs.meanings}
    held={held?.inputs.meanings}
    {deckWords}
    {lookup}
    {claudeReady}
    {onclaudeoff}
  />

  <GrammarSection
    bind:inputs={draft.inputs}
    bind:edits={draft.edits}
    {held}
    {lookup}
    {grammarFields}
    {unoffered}
  />

  {#if draft.inputs.partOfSpeech !== undefined}
    <TrickyForms
      partOfSpeech={draft.inputs.partOfSpeech}
      wordPointed={draft.inputs.wordPointed}
      {trickyFormsState}
      bind:trickyForms={draft.trickyForms}
      held={held?.trickyForms}
    />
    <ReadingHint
      partOfSpeech={draft.inputs.partOfSpeech}
      value={draft.edits.readingHint}
      held={held?.edits.readingHint}
      hint={readingHint}
      onedit={(value) => (draft.edits.readingHint = value)}
    />
  {/if}

  <BetterCardsSection
    inputs={draft.inputs}
    bind:edits={draft.edits}
    bind:media={draft.media}
    bind:examples={draft.examples}
    {held}
    {optionalFields}
    listeningOn={!cardTypesOffForNewWords.includes('Listening')}
    {claudeReady}
    {onclaudeoff}
  />

  <DictionaryCredit />

  <SaveBar
    word={wordToSave}
    {deckWords}
    {replacesDraft}
    {onnextcard}
    heldNote={inAnki?.note}
    {cardChoice}
    makesDeck={ankiSetup.current.makesDeck}
    hasAddedWord={ankiSetup.current.hasAddedWord}
    onsaved={saved}
    onloadagain={loadAgain}
    onlink={grammarFields.show}
    {claudeReady}
    {onclaudeoff}
    draftBlocker={draftBlocker(draft, lookup.picked, ankiSetup.current, readingHint)}
  />
</main>
