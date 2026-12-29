<script lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import type { FieldKey, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { meaningsRequest } from '@anki-hebrew/card/ai/meanings.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { suggestBlocker, suggestRequest } from '@anki-hebrew/card/ai/suggest.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import type { SpelledWord } from '@anki-hebrew/card/checks/homographs.ts';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
  isUntouched,
} from '@anki-hebrew/card/draft.ts';
import { type EntryPick, inputsForAnotherWord, pickEntry } from '@anki-hebrew/card/entry-pick.ts';
import { draftFromNote, type UnofferedValues } from '@anki-hebrew/card/from-note.ts';
import {
  draftRoot,
  holdsVerbPast,
  INPUT_NAMES,
  inputName,
  missingInputs,
  wordLabel,
} from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
import { NO_CHOICES } from '@anki-hebrew/card/prefill.ts';
import { fieldsShownFor } from '@anki-hebrew/card/shown-fields.ts';
import { noteToSave } from '@anki-hebrew/card/to-note.ts';
import { VARIANT_PROMPTS, variantFields, variantsUsed } from '@anki-hebrew/card/variants.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { hasHebrewLetters, hasLatinLetters } from '@anki-hebrew/hebrew/letters.ts';
import { onMount, tick, untrack } from 'svelte';
import { openNote } from '#lib/anki/notes.ts';
import { findSameMeaningNotes } from '#lib/anki/same-meaning-notes.ts';
import { type AnkiSetup, fetchAnkiSetup, type LoadedNote, readOnlyAnki } from '#lib/api/anki.ts';
import { dictionaryIndex, fetchHomographs } from '#lib/api/dictionary.ts';
import { keepWordInProgress, type WordInProgress } from '#lib/api/draft.ts';
import { VARIANTS_HELP } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import { describeError } from '#lib/problem.ts';
import type { SaveBlocker } from '#lib/save-messages.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';
import { ADDING_WORDS_PAGE_URL } from '#lib/site.ts';
import FieldGroup from './fields/FieldGroup.svelte';
import SuggestButton from './fields/SuggestButton.svelte';
import GrammarInputs from './grammar/GrammarInputs.svelte';
import Header from './header/Header.svelte';
import MeaningsSection from './meanings/MeaningsSection.svelte';
import MediaSection from './media/MediaSection.svelte';
import PartOfSpeechInput from './PartOfSpeechInput.svelte';
import SaveBar from './save/SaveBar.svelte';
import ExternalLink from './ui/ExternalLink.svelte';
import NewTabLink from './ui/NewTabLink.svelte';
import Section from './ui/Section.svelte';
import TextInput from './ui/TextInput.svelte';
import DeckCheck from './word/DeckCheck.svelte';
import DictionaryEntries from './word/DictionaryEntries.svelte';
import InfinitiveChoices from './word/InfinitiveChoices.svelte';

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
let draft: CardDraft = $state(start);
// What each change is marked against.
const held: Held<CardDraft> = $derived(inAnki?.draft);
// Until the human undoes the pick or types another word.
let picked: EntryPick | undefined = $state.raw(untrack(() => restoredWord?.picked));
// Until Anki answers, and if it can't, the learner counts as having added a word, so the help for a
// new one never flashes past the others.
const UNKNOWN_SETUP: AnkiSetup = {
  makesDeck: false,
  hasAddedWord: true,
};
let ankiSetup: AnkiSetup = $state.raw(UNKNOWN_SETUP);
let suggested: Suggestions = $state.raw({});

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
  if (needed.length > 0) {
    const inputs = needed.map((input) => ({ input, name: inputName(input, draft.inputs) }));
    return { kind: 'needed', inputs };
  }
  return undefined;
});

// English, or Hebrew spelled in English letters. Neither lookup could find it, and "no entry" would
// send the learner on to make a card from it.
const needsHebrewLetters = $derived(
  hasLatinLetters(draft.inputs.word) && !hasHebrewLetters(draft.inputs.word),
);
const lookup = searchAfterTyping(
  () => {
    // Once an entry is picked, the word it filled in isn't looked up again.
    if (picked !== undefined || needsHebrewLetters) return undefined;
    return draft.inputs.word.trim() || undefined;
  },
  (word) => lookUp(word, dictionaryIndex),
);
const choices = $derived(picked?.choices ?? NO_CHOICES);
// A verb's every meaning can take a preposition. The dictionary names them for few verbs, and for the
// entry, not for a meaning.
const prepositions = $derived(
  draft.inputs.partOfSpeech !== 'verb'
    ? undefined
    : {
        suggested:
          picked?.candidate.partOfSpeech === 'verb' ? picked.candidate.verb.prepositions : [],
      },
);
const deckWords = $derived([draft.inputs.word, ...(picked ? [picked.candidate.title] : [])]);
const meanings = $derived(filledMeanings(draft.inputs.meanings).map(({ english }) => english));
const sameMeaningSearch = searchAfterTyping(
  () => (meanings.length === 0 ? undefined : { meanings, words: deckWords }),
  async ({ meanings, words }) =>
    // The word's own note would otherwise be listed, once its word is retyped.
    (await findSameMeaningNotes(readOnlyAnki, meanings, words)).filter(
      (found) => found.noteId !== inAnki?.note.noteId,
    ),
);
// Looked up apart from `lookup`, which stops once an entry is picked.
const homographSearch = searchAfterTyping((): SpelledWord | undefined => {
  const { partOfSpeech, wordPointed: pointed } = draft.inputs;
  const word = draft.inputs.word.trim();
  if (partOfSpeech === undefined || needsHebrewLetters || word === '') return undefined;
  return { word, pointed, partOfSpeech, meanings };
}, fetchHomographs);
// A new word's spelling alone is cheap to type again, but one retyped in a note is an edit.
const replacesDraft = $derived(
  inAnki === undefined ? changedBeyondWord(blankDraft, draft) : hasChanged(inAnki.draft, draft),
);
// Not while Anki has a problem, since the header then says what to do first.
const showsFirstWordHelp = $derived(
  openedNote === undefined &&
    !ankiSetup.hasAddedWord &&
    ankiSetup.problem === undefined &&
    draft.inputs.word.trim() === '',
);
const claudeReady = $derived(claude.kind === 'ready');
// What closing the window would lose, or `undefined` once Anki holds it all.
const wordInProgress: WordInProgress | undefined = $derived(
  hasChanged(inAnki?.draft ?? blankDraft, draft)
    ? { note: inAnki?.note, draft: wordToSave.draft, picked }
    : undefined,
);

// Once Anki holds the word, a pick fills only what the draft leaves blank.
function pick(candidate: DictionaryCandidate) {
  const filled = pickEntry($state.snapshot(draft.inputs), candidate, {
    onlyBlanks: inAnki !== undefined,
  });
  draft.inputs = filled.inputs;
  picked = filled.picked;
}

// The word as typed offers its entries again.
function unpick() {
  if (picked === undefined) return;
  draft.inputs = picked.before;
  picked = undefined;
}

function retype() {
  const inputs = picked && inputsForAnotherWord(picked, draft.inputs.word);
  if (inputs === undefined) return;
  draft.inputs = inputs;
  picked = undefined;
}

// Most words use no variant and no comment, so each waits behind a button. Whatever writes into one
// shows it for good: a held note, typing, or the plural hint, the last two through `setEdit`.
// Emptying it again never pulls a field out from under the cursor. One that Anki holds shows even
// where the restored draft emptied it, so the learner sees what a save would remove.
let variantsShown = $state(
  Math.max(variantsUsed(start), variantsUsed(opened?.draft ?? blankDraft)),
);
let commentsShown = $state(
  [start, opened?.draft].some((each) => (each?.edits.comments ?? '').trim() !== ''),
);
type OptionalSection = {
  title: 'Hints and examples' | 'Unusual variants' | 'Comments';
  help?: string;
  fields: readonly FieldKey[];
};
// Each section's fields keep the order of the note type.
const OPTIONAL_SECTIONS: readonly OptionalSection[] = [
  { title: 'Hints and examples', fields: ['writingHint', 'readingHint', 'examples'] },
  {
    title: 'Unusual variants',
    help: VARIANTS_HELP,
    fields: VARIANT_PROMPTS.flatMap(variantFields),
  },
  { title: 'Comments', fields: ['comments'] },
];
const waitingFields: readonly FieldKey[] = $derived([
  ...VARIANT_PROMPTS.slice(variantsShown).flatMap(variantFields),
  ...(commentsShown ? [] : (['comments'] as const)),
]);
const optionalSections = $derived(
  OPTIONAL_SECTIONS.map(({ title, help, fields }) => {
    const usable = fields.filter((field) => shownFields.includes(field));
    return {
      title,
      help,
      shown: usable.filter((field) => !waitingFields.includes(field)),
      waiting: usable.some((field) => waitingFields.includes(field)),
    };
  }),
);
// A section with a field shown offers its own next one.
const offeredSections = $derived(
  optionalSections
    .filter(({ shown, waiting }) => shown.length === 0 && waiting)
    .map(({ title }) => title),
);

async function showVariant() {
  const prompt = VARIANT_PROMPTS[variantsShown];
  variantsShown += 1;
  if (prompt !== undefined) await focusField(prompt);
}

async function showComments() {
  commentsShown = true;
  await focusField('comments');
}

async function focusField(field: FieldKey) {
  await tick();
  document.getElementById(inputId(field))?.focus();
}

function setEdit(field: FieldKey, value: string) {
  draft.edits[field] = value;
  variantsShown = Math.max(variantsShown, variantsUsed(draft));
}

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
    word={draft.inputs.wordPointed.trim() === '' ? draft.inputs.word : draft.inputs.wordPointed}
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
  <Section title="Word">
    <div class="grid items-start gap-4 sm:grid-cols-2">
      <div class="grid content-start gap-1">
        <TextInput
          id={inputId('word')}
          label={wordLabel(draft.inputs, 'without')}
          lang="he"
          takesFocus={openedNote === undefined}
          choices={choices.word}
          held={held?.inputs.word}
          bind:value={draft.inputs.word}
          oninput={retype}
        />
        {#if picked !== undefined && choices.infinitives !== undefined}
          <InfinitiveChoices
            label={wordLabel(draft.inputs, 'without')}
            verb={picked.candidate.pointed ?? picked.candidate.title}
            infinitives={choices.infinitives}
            bind:word={draft.inputs.word}
            bind:wordPointed={draft.inputs.wordPointed}
          />
        {/if}
      </div>
    </div>
    {#if showsFirstWordHelp}
      <div>
        <p>
          Type a Hebrew word you want to learn, like <bdi lang="he">כלב</bdi>. Wiktionary, a free
          dictionary, will fill in most of the rest.
        </p>
        <NewTabLink class="link" href={ADDING_WORDS_PAGE_URL}>See how to add a word</NewTabLink>
      </div>
    {/if}
    {#if needsHebrewLetters}
      <p>Type the word in Hebrew letters, like <bdi lang="he">כלב</bdi>.</p>
    {/if}
    <DeckCheck
      words={needsHebrewLetters ? [] : deckWords}
      root={draftRoot(draft.inputs)}
      ownNoteId={inAnki?.note.noteId}
      {replacesDraft}
      onopen={(opened) => onopennote?.(opened)}
    />
    <DictionaryEntries
      word={draft.inputs.word}
      verbPast={withVerbPast ? draft.inputs.verb.pastUnpointed : undefined}
      lookup={lookup.current}
      {picked}
      editing={inAnki !== undefined}
      startsOpen={start.inputs.partOfSpeech === undefined}
      onpick={pick}
      onunpick={unpick}
    />
    <!-- In the Word section, under Wiktionary's entries, since picking one chooses it. -->
    <PartOfSpeechInput
      bind:partOfSpeech={draft.inputs.partOfSpeech}
      held={held && (held.inputs.partOfSpeech ?? '')}
      offered={choices.partOfSpeech}
      unoffered={unoffered.partOfSpeech}
    />
  </Section>

  <MeaningsSection
    bind:meanings={draft.inputs.meanings}
    held={held?.inputs.meanings}
    {prepositions}
    claudeRequest={draft.inputs.partOfSpeech !== undefined && claudeReady
      ? meaningsRequest(
          {
            partOfSpeech: draft.inputs.partOfSpeech,
            word: draft.inputs.word,
            pointed: draft.inputs.wordPointed,
            meanings: draft.inputs.meanings,
          },
          picked?.candidate,
        )
      : undefined}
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
      {choices}
      {unoffered}
      edits={draft.edits}
      {shownFields}
      onedit={setEdit}
    />
    {#if draft.inputs.partOfSpeech !== undefined && shownFields.includes('forms')}
      {@render fieldGroup(['forms'], draft.inputs.partOfSpeech, 'Grammar')}
    {/if}
  </Section>

  <!-- Not “the rest is optional”, since some words do need a hint. -->
  {#if openedNote === undefined}
    <p class="hint">
      Your word needs only the parts above. Each section below makes its cards better.
    </p>
  {/if}

  <MediaSection
    bind:media={draft.media}
    held={held?.media}
    listeningOn={!cardTypesOff.includes('Listening')}
    {meanings}
    word={{ unpointed: draft.inputs.word, pointed: draft.inputs.wordPointed }}
    verbPast={withVerbPast
      ? { unpointed: draft.inputs.verb.pastUnpointed, pointed: draft.inputs.verb.pastPointed }
      : undefined}
  />

  {#snippet fieldGroup(fields: readonly FieldKey[], partOfSpeech: PartOfSpeech, title: string)}
    <FieldGroup
      {fields}
      {title}
      {partOfSpeech}
      edits={draft.edits}
      {held}
      word={draft.inputs.word.trim()}
      bind:examples={draft.examples}
      examplesWithoutWord={examplesWithoutWord({
        examples: draft.examples,
        inputs: draft.inputs,
        formsField: draft.edits.forms ?? '',
      })}
      sameMeaningSearch={sameMeaningSearch.current}
      homographSearch={homographSearch.current}
      {suggested}
      onedit={setEdit}
      bind:promptImages={draft.media.promptImages}
    />
  {/snippet}

  {#if draft.inputs.partOfSpeech !== undefined}
    {@const partOfSpeech = draft.inputs.partOfSpeech}
    {@const request = suggestRequest(draft, partOfSpeech)}
    {#snippet suggest()}
      <SuggestButton
        {request}
        blocker={suggestBlocker(request, draft)}
        edits={draft.edits}
        examples={draft.examples}
        onedit={setEdit}
        onexamples={(examples) => (draft.examples = examples)}
        {onclaudeoff}
        bind:suggested
      />
    {/snippet}
    {#each optionalSections as { title, help, shown, waiting } (title)}
      {#if shown.length > 0}
        <Section
          {title}
          description={help}
          actions={title === 'Hints and examples' && claudeReady ? suggest : undefined}
        >
          {@render fieldGroup(shown, partOfSpeech, title)}
          {#if waiting}
            <button type="button" class="text-sm" onclick={showVariant}>+ Another variant</button>
          {/if}
        </Section>
      {/if}
    {/each}
    <!-- Each label says what the field does, since its section and help don't show yet. -->
    {#if offeredSections.length > 0}
      <div class="flex flex-wrap gap-2 text-sm">
        {#if offeredSections.includes('Unusual variants')}
          <button type="button" onclick={showVariant}>+ Add a card for a tricky form</button>
        {/if}
        {#if offeredSections.includes('Comments')}
          <button type="button" onclick={showComments}>
            + Add a comment to show with the answer
          </button>
        {/if}
      </div>
    {/if}
  {/if}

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
    {replacesDraft}
    {onnextcard}
    heldNote={inAnki?.note}
    {cardTypesOff}
    makesDeck={ankiSetup.makesDeck}
    hasAddedWord={ankiSetup.hasAddedWord}
    onsaved={saved}
    onloadagain={loadAgain}
    {claudeReady}
    {onclaudeoff}
    {draftBlocker}
    partOfSpeech={draft.inputs.partOfSpeech}
  />
</main>
