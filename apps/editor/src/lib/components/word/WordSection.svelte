<script lang="ts">
import { wordLabel } from '@anki-hebrew/card/input-names.ts';
import { type CardInputsDraft, draftRoot, holdsVerbPast } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import { inputId } from '#lib/input-ids.ts';
import { ADDING_WORDS_PAGE_URL } from '#lib/site.ts';
import NewTabLink from '../ui/NewTabLink.svelte';
import Section from '../ui/Section.svelte';
import TextInput from '../ui/TextInput.svelte';
import DeckCheck from './DeckCheck.svelte';
import DictionaryEntries from './DictionaryEntries.svelte';
import InfinitiveChoices from './InfinitiveChoices.svelte';
import PartOfSpeechInput from './PartOfSpeechInput.svelte';
import type { WordLookup } from './word-lookup.svelte.ts';

let {
  inputs = $bindable(),
  lookup,
  held,
  unofferedPartOfSpeech,
  ownNoteId,
  takesFocus,
  isFirstWord,
  replacesDraft,
  onopennote,
}: {
  inputs: CardInputsDraft;
  lookup: WordLookup;
  held: Held<CardInputsDraft>;
  // What a loaded note holds that no part of speech's chip offers.
  unofferedPartOfSpeech: string | undefined;
  // The word's own note once Anki holds it.
  ownNoteId: number | undefined;
  takesFocus: boolean;
  // Whether to help a learner who has never added a word, until they type one.
  isFirstWord: boolean;
  // Whether opening a note would lose something typed.
  replacesDraft: boolean;
  onopennote?: (note: LoadedNote) => void;
} = $props();

// A word in the deck is Hebrew, whether or not its note has a part of speech.
const label = $derived(
  inputs.partOfSpeech === undefined && ownNoteId === undefined
    ? 'Word, in Hebrew or English'
    : wordLabel(inputs, 'without'),
);
const infinitives = $derived(lookup.choices.infinitives);
</script>

<Section title="Word">
  <div class="grid items-start gap-4 sm:grid-cols-2">
    <div class="grid content-start gap-1">
      <TextInput
        id={inputId('word')}
        {label}
        lang={lookup.english === undefined ? 'he' : 'en'}
        {takesFocus}
        choices={lookup.choices.word}
        held={held?.word}
        bind:value={inputs.word}
        oninput={lookup.retype}
      />
      {#if lookup.picked !== undefined && infinitives !== undefined}
        <InfinitiveChoices
          {label}
          verb={lookup.picked.candidate.pointed ?? lookup.picked.candidate.title}
          {infinitives}
          bind:word={inputs.word}
          bind:wordPointed={inputs.wordPointed}
        />
      {/if}
    </div>
  </div>
  {#if isFirstWord && inputs.word.trim() === ''}
    <div>
      <p>
        Type a word you want to learn, in Hebrew or English, like <bdi lang="he">כלב</bdi> or “dog”.
        Wiktionary, a free dictionary, will fill in most of the rest.
      </p>
      <NewTabLink class="link" href={ADDING_WORDS_PAGE_URL}>See how to add a word</NewTabLink>
    </div>
  {/if}
  <DeckCheck
    words={lookup.deckWords}
    english={lookup.english}
    root={draftRoot(inputs)}
    {ownNoteId}
    {replacesDraft}
    onopen={(opened) => onopennote?.(opened)}
  />
  <DictionaryEntries
    word={inputs.word}
    english={lookup.english}
    verbPast={holdsVerbPast(inputs) ? inputs.verb.pastUnpointed : undefined}
    lookup={lookup.answer}
    picked={lookup.picked}
    editing={ownNoteId !== undefined}
    startsOpen={inputs.partOfSpeech === undefined}
    onpick={lookup.pick}
    onunpick={lookup.unpick}
  />
  <!-- Under Wiktionary's entries, since picking one chooses it. -->
  <PartOfSpeechInput
    bind:partOfSpeech={inputs.partOfSpeech}
    held={held && (held.partOfSpeech ?? '')}
    offered={lookup.choices.partOfSpeech}
    unoffered={unofferedPartOfSpeech}
  />
</Section>
