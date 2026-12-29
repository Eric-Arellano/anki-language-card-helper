<script lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import {
  FIELD_NAMES,
  type FieldKey,
  type PartOfSpeech,
  shownFieldGroups,
} from '@anki-hebrew/anki/note-type.ts';
import { meaningsRequest } from '@anki-hebrew/card/ai/meanings.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { suggestBlocker, suggestRequest } from '@anki-hebrew/card/ai/suggest.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import {
  type CardDraft,
  changedBeyondWord,
  copyDraft,
  emptyCardDraft,
  hasChanged,
  isUntouched,
} from '@anki-hebrew/card/draft.ts';
import { type EntryPick, inputsForAnotherWord, pickEntry } from '@anki-hebrew/card/entry-pick.ts';
import { draftFromNote, type NoteDraft } from '@anki-hebrew/card/from-note.ts';
import {
  draftRoot,
  holdsVerbPast,
  INPUT_NAMES,
  inputName,
  missingInputs,
  wordLabel,
} from '@anki-hebrew/card/inputs.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings/filled.ts';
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
import { GROUP_HELP } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import { describeError } from '#lib/problem.ts';
import type { SaveBlocker } from '#lib/save-messages.ts';
import { ADDING_WORDS_PAGE_URL } from '#lib/site.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';
import FieldGroup from './fields/FieldGroup.svelte';
import SuggestButton from './fields/SuggestButton.svelte';
import GrammarInputs from './grammar/GrammarInputs.svelte';
import Header from './header/Header.svelte';
import MeaningsSection from './meanings/MeaningsSection.svelte';
import MediaSection from './media/MediaSection.svelte';
import PartOfSpeechInput from './PartOfSpeechInput.svelte';
import SaveBar from './save/SaveBar.svelte';
import ExternalLink from './ui/ExternalLink.svelte';
import Section from './ui/Section.svelte';
import TextInput from './ui/TextInput.svelte';
import DeckCheck from './word/DeckCheck.svelte';
import DictionaryEntries from './word/DictionaryEntries.svelte';
import InfinitiveChoices from './word/InfinitiveChoices.svelte';

let {
  note,
  restoredWord,
  claude,
  cardTypesOff,
  onclaudeoff,
  onclaudeon,
  onsettings,
  onnextcard,
  onopennote,
}: {
  // The note this editor edits, or `undefined` for a new one. Read once, since the page remounts
  // the editor for each card.
  note?: LoadedNote;
  // What the last window left unfinished of `note`, or of a new word. Read once too.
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

function draftInAnki(): NoteDraft {
  return note === undefined ? { ...emptyCardDraft(), unoffered: {} } : draftFromNote(note.fields);
}

const { unoffered, ...inAnki } = draftInAnki();
const start = untrack(() => restoredWord?.draft) ?? inAnki;
const editedWord =
  untrack(() => note) === undefined ? undefined : inAnki.inputs.wordPointed || inAnki.inputs.word;
const pageTitle = `${editedWord === undefined ? 'New word' : `Editing ${editedWord}`} · Hebrew card helper`;
// The note as Anki last answered with it: as loaded, then as each save left it.
let heldNote: LoadedNote | undefined = $state.raw(untrack(() => note));
// A state proxy never writes back to `start`, so it stays what the editor began with.
let draft: CardDraft = $state(start);
// The draft as Anki last held it, which changes are marked against: as loaded, then as each save
// left it, so the markers clear after a save.
let baseline: CardDraft = $state.raw(inAnki);
// Only while there is a note in Anki to differ from.
const marked = $derived(heldNote === undefined ? undefined : baseline);
// Until the human undoes the pick or types another word.
let picked: EntryPick | undefined = $state.raw(untrack(() => restoredWord?.picked));
// Until Anki answers, and if it can't, the learner counts as having added a word, so the help for a
// new one never flashes past the others.
const UNKNOWN_SETUP: AnkiSetup = {
  fieldOrder: FIELD_NAMES,
  makesDeck: false,
  hasAddedWord: true,
};
let ankiSetup: AnkiSetup = $state.raw(UNKNOWN_SETUP);
let suggested: Suggestions = $state.raw({});

// The fields shown depend only on the part of speech, in the order Anki's note type holds them.
const shownGroups = $derived(
  draft.inputs.partOfSpeech === undefined
    ? []
    : shownFieldGroups(ankiSetup.fieldOrder, draft.inputs.partOfSpeech),
);
const shownFields = $derived(shownGroups.flatMap((group) => group.fields));
// The `Grammar` group sits with the word's forms, in their own section.
const grammarFields = $derived(shownGroups.find(({ group }) => group === 'Grammar')?.fields ?? []);
const sectionGroups = $derived(shownGroups.filter(({ group }) => group !== 'Grammar'));
const withVerbPast = $derived(holdsVerbPast(draft.inputs));
// What the save bar reviews and saves. Each edit makes another rather than changing this one, so a
// save under way still writes only what was reviewed.
const wordToSave = $derived.by(() => {
  const copy = copyDraft(draft);
  return { draft: copy, ...noteToSave(copy, heldNote?.fields) };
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
// Once an entry is picked, the word it filled in isn't looked up again.
const lookupWord = $derived(
  picked === undefined && !needsHebrewLetters ? draft.inputs.word.trim() : '',
);
// `{#await}` shows only the latest promise, so an older lookup's reply never lands.
const lookup = $derived(
  lookupWord === ''
    ? undefined
    : afterTypingPauses(
        lookupWord,
        () => lookupWord,
        () => lookUp(lookupWord, dictionaryIndex),
      ),
);
const choices = $derived(picked?.choices ?? {});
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
const sameMeaningQuery = $derived(JSON.stringify([meanings, deckWords]));
// `meanings` is a new array whenever any meaning changes, its preposition included, so the search
// reads only these two synchronously, which change only when the search would.
const hasMeaning = $derived(meanings.length > 0);
const sameMeaningSearch = $derived(
  !hasMeaning
    ? undefined
    : afterTypingPauses(
        sameMeaningQuery,
        () => sameMeaningQuery,
        async () =>
          // The note being edited, with its word retyped, would otherwise list itself.
          (await findSameMeaningNotes(readOnlyAnki, meanings, deckWords)).filter(
            (found) => found.noteId !== note?.noteId,
          ),
      ),
);
// Looked up apart from `lookup`, which stops once an entry is picked.
const spelledWord = $derived(
  draft.inputs.partOfSpeech === undefined || needsHebrewLetters || draft.inputs.word.trim() === ''
    ? undefined
    : {
        word: draft.inputs.word.trim(),
        pointed: draft.inputs.wordPointed,
        partOfSpeech: draft.inputs.partOfSpeech,
        meanings,
      },
);
const homographQuery = $derived(spelledWord && JSON.stringify(spelledWord));
// Reads only the query synchronously, as `sameMeaningSearch` does.
const homographSearch = $derived(
  homographQuery === undefined
    ? undefined
    : afterTypingPauses(
        homographQuery,
        () => homographQuery,
        async () => (spelledWord === undefined ? [] : fetchHomographs(spelledWord)),
      ),
);
// A new word's spelling alone is cheap to type again, but one retyped in a note is an edit.
const replacesDraft = $derived(
  heldNote === undefined ? changedBeyondWord(baseline, draft) : hasChanged(baseline, draft),
);
// Not while Anki has a problem, since the header then says what to do first.
const showsFirstWordHelp = $derived(
  note === undefined &&
    !ankiSetup.hasAddedWord &&
    ankiSetup.problem === undefined &&
    draft.inputs.word.trim() === '',
);
const claudeReady = $derived(claude.kind === 'ready');
// What closing the window would lose, or `undefined` once Anki holds it all.
const wordInProgress: WordInProgress | undefined = $derived(
  hasChanged(baseline, draft) ? { note: heldNote, draft: wordToSave.draft, picked } : undefined,
);

// While editing, a pick fills only what the note leaves blank, rather than starting a new one.
function pick(candidate: DictionaryCandidate) {
  const filled = pickEntry($state.snapshot(draft.inputs), candidate, {
    editing: note !== undefined,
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
let variantsShown = $state(Math.max(variantsUsed(start), variantsUsed(inAnki)));
let commentsShown = $state(
  [start, inAnki].some(({ edits }) => (edits.comments ?? '').trim() !== ''),
);
const waitingFields: readonly FieldKey[] = $derived([
  ...VARIANT_PROMPTS.slice(variantsShown).flatMap(variantFields),
  ...(commentsShown ? [] : (['comments'] as const)),
]);
const optionalSections = $derived(
  sectionGroups.map(({ group, fields }) => ({
    group,
    shown: fields.filter((field) => !waitingFields.includes(field)),
    waiting: fields.some((field) => waitingFields.includes(field)),
  })),
);
// A section with a field shown offers its own next one.
const offeredGroups = $derived(
  optionalSections.filter(({ shown }) => shown.length === 0).map(({ group }) => group),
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
  heldNote = note;
  baseline = savedDraft;
}

async function loadAgain() {
  if (heldNote !== undefined) onopennote?.(await openNote(readOnlyAnki, heldNote.noteId));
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
          takesFocus={note === undefined}
          choices={choices.word}
          held={marked?.inputs.word}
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
        <a class="link" href={ADDING_WORDS_PAGE_URL} target="_blank" rel="noreferrer"
          >See how to add a word</a
        >
      </div>
    {/if}
    {#if needsHebrewLetters}
      <p>Type the word in Hebrew letters, like <bdi lang="he">כלב</bdi>.</p>
    {/if}
    <DeckCheck
      words={needsHebrewLetters ? [] : deckWords}
      root={draftRoot(draft.inputs)}
      editingNoteId={note?.noteId}
      {replacesDraft}
      onopen={(opened) => onopennote?.(opened)}
    />
    <DictionaryEntries
      word={draft.inputs.word}
      verbPast={withVerbPast ? draft.inputs.verb.unpointedPast : undefined}
      {lookup}
      picked={picked?.candidate}
      editing={note !== undefined}
      startsOpen={start.inputs.partOfSpeech === undefined}
      onpick={pick}
      onunpick={unpick}
    />
    <!-- In the Word section, under Wiktionary's entries, since picking one chooses it. -->
    <PartOfSpeechInput
      bind:partOfSpeech={draft.inputs.partOfSpeech}
      held={marked && (marked.inputs.partOfSpeech ?? '')}
      offered={choices.partOfSpeech}
      unoffered={unoffered.partOfSpeech}
    />
  </Section>

  <MeaningsSection
    bind:meanings={draft.inputs.meanings}
    held={marked?.inputs.meanings}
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
      held={marked?.inputs}
      {choices}
      {unoffered}
      edits={draft.edits}
      {shownFields}
      onedit={setEdit}
    />
    {#if draft.inputs.partOfSpeech !== undefined && grammarFields.length > 0}
      {@render fieldGroup(grammarFields, draft.inputs.partOfSpeech, 'Grammar')}
    {/if}
  </Section>

  <!-- Not “the rest is optional”, since some words do need a hint. -->
  {#if note === undefined}
    <p class="hint">
      Your word needs only the parts above. Images, recordings, hints, and examples make its cards
      better.
    </p>
  {/if}

  <MediaSection
    bind:media={draft.media}
    held={marked?.media}
    listeningOn={!cardTypesOff.includes('Listening')}
    {meanings}
    word={{ unpointed: draft.inputs.word, pointed: draft.inputs.wordPointed }}
    verbPast={withVerbPast
      ? { unpointed: draft.inputs.verb.unpointedPast, pointed: draft.inputs.verb.past }
      : undefined}
  />

  {#snippet fieldGroup(fields: readonly FieldKey[], partOfSpeech: PartOfSpeech, title: string)}
    <FieldGroup
      {fields}
      {title}
      {partOfSpeech}
      edits={draft.edits}
      held={marked}
      word={draft.inputs.word.trim()}
      bind:examples={draft.examples}
      examplesWithoutWord={examplesWithoutWord({
        examples: draft.examples,
        inputs: draft.inputs,
        formsField: draft.edits.forms ?? '',
      })}
      {sameMeaningSearch}
      {homographSearch}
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
    {#each optionalSections as { group, shown, waiting } (group)}
      {#if shown.length > 0}
        <Section
          title={group}
          description={GROUP_HELP[group]}
          actions={group === 'Hints and examples' && claudeReady ? suggest : undefined}
        >
          {@render fieldGroup(shown, partOfSpeech, group)}
          {#if waiting}
            <button type="button" class="text-sm" onclick={showVariant}>+ Another variant</button>
          {/if}
        </Section>
      {/if}
    {/each}
    <!-- Each label says what the field does, since its section and help don't show yet. -->
    {#if offeredGroups.length > 0}
      <div class="flex flex-wrap gap-2 text-sm">
        {#if offeredGroups.includes('Unusual variants')}
          <button type="button" onclick={showVariant}>+ Add a card for a tricky form</button>
        {/if}
        {#if offeredGroups.includes('Comments')}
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
      <a class="link" href="https://en.wiktionary.org/" target="_blank" rel="noreferrer"
        >Wiktionary</a
      >’s contributors wrote the dictionary. The card helper adapts the dictionary under the
      <a
        class="link"
        href="https://creativecommons.org/licenses/by-sa/4.0/"
        target="_blank"
        rel="noreferrer"
        >CC BY-SA 4.0</a
      >
      license.
    </p>
  </footer>

  <SaveBar
    word={wordToSave}
    {replacesDraft}
    {onnextcard}
    {heldNote}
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
