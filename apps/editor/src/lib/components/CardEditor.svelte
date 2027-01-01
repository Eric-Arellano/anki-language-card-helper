<script lang="ts">
import { cardsAddedBy, type OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { FIELDS, type FieldKey, fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
  isUntouched,
} from '@anki-hebrew/card/draft.ts';
import { INPUT_NAMES, inputName } from '@anki-hebrew/card/input-names.ts';
import { hebrewWord, holdsVerbPast, missingInputs } from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { sameEnglishAs } from '@anki-hebrew/card/meanings/other-words.ts';
import { isRareWord } from '@anki-hebrew/card/meanings/rare-senses.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import { draftFromNote, type UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import { fieldsShownFor } from '@anki-hebrew/card/note/shown-fields.ts';
import { noteToSave } from '@anki-hebrew/card/note/to-note.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onMount, untrack } from 'svelte';
import { openNote } from '#lib/anki/notes.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { readOnlyAnki } from '#lib/api/anki/reads.ts';
import { type AnkiSetup, fetchAnkiSetup } from '#lib/api/anki/setup.ts';
import { keepWordInProgress, type WordInProgress } from '#lib/api/draft.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import { describeError } from '#lib/problem.ts';
import type { NeededInput, SaveBlocker } from '#lib/save-messages.ts';
import CommentsRow from './fields/CommentsRow.svelte';
import ExamplesRow from './fields/ExamplesRow.svelte';
import FieldGrid from './fields/FieldGrid.svelte';
import { createOptionalFields } from './fields/optional-fields.svelte.ts';
import ReadingHint from './fields/ReadingHint.svelte';
import { createReadingHint } from './fields/reading-hint.svelte.ts';
import TextField from './fields/TextField.svelte';
import TrickyFormsRow from './fields/TrickyFormsRow.svelte';
import GrammarInputs from './grammar/GrammarInputs.svelte';
import Header from './header/Header.svelte';
import { createDeckWords } from './meanings/deck-words.svelte.ts';
import MeaningsSection from './meanings/MeaningsSection.svelte';
import MediaRows from './media/MediaRows.svelte';
import { createCardChoice } from './save/card-choice.svelte.ts';
import { createHeldCards } from './save/held-cards.svelte.ts';
import SaveBar from './save/SaveBar.svelte';
import { fieldsToReview } from './save/saving.svelte.ts';
import ExternalLink from './ui/ExternalLink.svelte';
import NewTabLink from './ui/NewTabLink.svelte';
import Row from './ui/Row.svelte';
import Section from './ui/Section.svelte';
import WordSection from './word/WordSection.svelte';
import { createWordLookup } from './word/word-lookup.svelte.ts';

let {
  openedNote,
  restoredWord,
  claude,
  cardTypesOff,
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
  // The card types the learner turned off for new words.
  cardTypesOff: readonly OptionalCardType[];
  // Called when a reply says Claude can no longer answer, such as at a spend limit.
  onclaudeoff?: (access: ClaudeAccess) => void;
  // Called when the learner says Claude can answer again.
  onclaudeon?: () => void;
  onsettings?: () => void;
  onnextcard?: () => void;
  onopennote?: (note: LoadedNote) => void;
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
// Until Anki answers, and if it can't, the learner counts as having added a word, so the help for a
// new one never flashes past the others.
const UNKNOWN_SETUP: AnkiSetup = {
  makesDeck: false,
  hasAddedWord: true,
};
let ankiSetup: AnkiSetup = $state.raw(UNKNOWN_SETUP);
// Here rather than in the examples' row, which goes away while an undone pick leaves the word
// without a part of speech.
let examplesAnswered: SuggestRequest | undefined = $state.raw();

const shownFields: readonly FieldKey[] = $derived(fieldsShownFor(draft.inputs.partOfSpeech));
const withVerbPast = $derived(holdsVerbPast(draft.inputs));
// What the save bar reviews and saves. Each edit makes another rather than changing this one, so a
// save under way still writes only what was reviewed.
const wordToSave = $derived.by(() => {
  const copy = copyDraft(draft);
  return { draft: copy, ...noteToSave(copy, inAnki?.note.fields) };
});
const draftBlocker = $derived.by((): SaveBlocker | undefined => {
  if (ankiSetup.problem !== undefined) return { kind: 'setupProblem' };
  if (isUntouched(draft)) return { kind: 'untouched' };
  const needed = missingInputs(draft.inputs);
  const inputs: NeededInput[] = [
    ...needed.map((input) => ({ input, name: inputName(input, draft.inputs) })),
    ...(readingHint.isMissing ? [{ input: 'readingHint' as const, name: 'reading hint' }] : []),
  ];
  if (inputs.length > 0) return { kind: 'needed', inputs };
  return readingHint.isPending ? { kind: 'lookingUpReadings' } : undefined;
});

const pickedEntry = $derived(lookup.picked?.candidate);
// A verb's every meaning can take a preposition. The dictionary names them for few verbs, and for the
// entry, not for a meaning.
const prepositions = $derived(
  draft.inputs.partOfSpeech !== 'verb'
    ? undefined
    : {
        suggested: pickedEntry?.partOfSpeech === 'verb' ? pickedEntry.verb.prepositions : [],
      },
);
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
    const { partOfSpeech, wordPointed: pointed } = draft.inputs;
    if (partOfSpeech === undefined || word.trim() === '') return undefined;
    return { word: word.trim(), pointed, partOfSpeech, meanings };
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
  cardTypesOff: () => cardTypesOff,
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
  openedNote === undefined && !ankiSetup.hasAddedWord && ankiSetup.problem === undefined,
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
  if (inAnki !== undefined) onopennote?.(await openNote(readOnlyAnki, inAnki.note.noteId));
}

async function checkSetup() {
  try {
    ankiSetup = await fetchAnkiSetup();
  } catch (error) {
    ankiSetup = { ...UNKNOWN_SETUP, problem: describeError(error) };
  }
}

onMount(checkSetup);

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
    setupProblem={ankiSetup.problem}
    onrecheck={checkSetup}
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
    pointed={draft.inputs.wordPointed}
    partOfSpeech={draft.inputs.partOfSpeech}
    bind:meanings={draft.inputs.meanings}
    held={held?.inputs.meanings}
    {prepositions}
    {deckWords}
    {lookup}
    {claudeReady}
    {onclaudeoff}
  />

  <Section title="Grammar">
    {#snippet actions()}
      <ExternalLink
        label={LINKS.pealim.label}
        url={buildLinkUrl(LINKS.pealim, draft.inputs.word)}
        blankInput={INPUT_NAMES.word}
      />
    {/snippet}
    <GrammarInputs
      bind:inputs={draft.inputs}
      held={held?.inputs}
      choices={lookup.choices}
      {unoffered}
      edits={draft.edits}
      {shownFields}
      onedit={optionalFields.setEdit}
    />
    {#if draft.inputs.partOfSpeech !== undefined && shownFields.includes('forms')}
      <FieldGrid>
        <TextField
          field="forms"
          partOfSpeech={draft.inputs.partOfSpeech}
          edits={draft.edits}
          held={held?.edits}
          onedit={optionalFields.setEdit}
        />
      </FieldGrid>
    {/if}
  </Section>

  {#if draft.inputs.partOfSpeech !== undefined}
    <ReadingHint
      partOfSpeech={draft.inputs.partOfSpeech}
      edits={draft.edits}
      held={held?.edits}
      hint={readingHint}
      onedit={optionalFields.setEdit}
    />
  {/if}

  {#if openedNote === undefined}
    <p class="hint">Your word needs only the parts above.</p>
  {/if}

  <Section title="Make your cards better">
    <div>
      <MediaRows
        bind:media={draft.media}
        held={held?.media}
        listeningOn={!cardTypesOff.includes('Listening')}
        meanings={draft.inputs.meanings}
        word={{ unpointed: word, pointed: draft.inputs.wordPointed }}
        verbPast={withVerbPast
          ? { unpointed: draft.inputs.verb.pastUnpointed, pointed: draft.inputs.verb.pastPointed }
          : undefined}
      />
      {#if draft.inputs.partOfSpeech !== undefined}
        {@const partOfSpeech = draft.inputs.partOfSpeech}
        <ExamplesRow
          inputs={draft.inputs}
          {partOfSpeech}
          edits={draft.edits}
          bind:examples={draft.examples}
          {held}
          {optionalFields}
          {claudeReady}
          bind:answered={examplesAnswered}
          {onclaudeoff}
        />
        {#if optionalFields.trickyForms.length > 0}
          <TrickyFormsRow
            {optionalFields}
            {partOfSpeech}
            edits={draft.edits}
            {held}
            bind:promptImages={draft.media.promptImages}
          />
        {/if}
        {#if optionalFields.commentsShown}
          <CommentsRow
            {partOfSpeech}
            edits={draft.edits}
            held={held?.edits}
            onedit={optionalFields.setEdit}
          />
        {/if}
        <!-- Each label says what the field does, since its row and help don't show yet. Once a tricky form
             shows, its row offers the next. -->
        {@const offersTrickyForm =
          optionalFields.trickyForms.length === 0 && optionalFields.trickyFormWaits}
        {#if offersTrickyForm || !optionalFields.commentsShown}
          <Row name="More">
            <div class="flex flex-wrap gap-2 text-sm @lg:pt-1">
              {#if offersTrickyForm}
                <button type="button" onclick={optionalFields.showTrickyForm}>
                  + Add a card for a tricky form
                </button>
              {/if}
              {#if !optionalFields.commentsShown}
                <button type="button" onclick={optionalFields.showComments}>
                  + Add a comment to show with the answer
                </button>
              {/if}
            </div>
          </Row>
        {/if}
      {/if}
    </div>
  </Section>

  <!-- CC BY-SA asks for this wherever the entries are shown. Once here, not beside each entry. -->
  <footer>
    <p class="hint">
      <NewTabLink class="link" href="https://en.wiktionary.org/">Wiktionary</NewTabLink>’s
      contributors wrote the dictionary. The card helper adapts the dictionary under the
      <NewTabLink class="link" href="https://creativecommons.org/licenses/by-sa/4.0/"
        >CC BY-SA 4.0</NewTabLink
      >
      license.
    </p>
  </footer>

  <SaveBar
    word={wordToSave}
    {deckWords}
    {replacesDraft}
    {onnextcard}
    heldNote={inAnki?.note}
    {cardChoice}
    makesDeck={ankiSetup.makesDeck}
    hasAddedWord={ankiSetup.hasAddedWord}
    onsaved={saved}
    onloadagain={loadAgain}
    {claudeReady}
    {onclaudeoff}
    {draftBlocker}
  />
</main>
