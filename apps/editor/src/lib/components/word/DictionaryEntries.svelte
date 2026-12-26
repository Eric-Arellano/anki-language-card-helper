<script lang="ts">
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { untrack } from 'svelte';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import { buildLinkUrl, LINKS, wiktionaryPage } from '#lib/links.ts';
import CopyDetails from '../ui/CopyDetails.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';

let {
  word,
  verbPast,
  lookup,
  picked,
  editing,
  startsOpen,
  onpick,
  onunpick,
}: {
  word: string;
  // The unpointed past for “he”, while the note holds one: a verb's Wiktionary title.
  verbPast: string | undefined;
  // `undefined` while there's nothing to look up; resolves to `undefined` while typing goes on.
  lookup: Promise<DictionaryLookup | undefined> | undefined;
  picked: DictionaryCandidate | undefined;
  // While editing, a pick only fills blanks, so the entries say so.
  editing: boolean;
  // While editing, whether the entries show before the human asks for them.
  startsOpen: boolean;
  onpick: (candidate: DictionaryCandidate) => void;
  onunpick: () => void;
} = $props();

// Kept across a pick, so Undo and choose another shows the entries again.
let open = $state(untrack(() => startsOpen));

function summary({ match, candidates }: DictionaryLookup): string {
  const count = `${candidates.length} ${candidates.length === 1 ? 'entry' : 'entries'}`;
  return `Fill blanks from Wiktionary (${match === 'exact' ? count : `${count}, spelled differently`})`;
}
</script>

{#snippet headline(candidate: DictionaryCandidate)}
  <span class="text-2xl" lang="he" dir="rtl">{candidate.pointed ?? candidate.title}</span>
  <span class="text-sm text-taupe-400">{candidate.wiktionaryPartOfSpeech}</span>
  {#if candidate.roots.length > 0}
    <span class="text-sm text-taupe-400">
      root <bdi lang="he">{candidate.roots.join(', ')}</bdi>
    </span>
  {/if}
{/snippet}

{#snippet wiktionaryLink(result: DictionaryLookup | undefined)}
  {@const page = wiktionaryPage({ word, verbPast, picked, lookup: result })}
  <ExternalLink
    label={LINKS.wiktionary.label}
    url={buildLinkUrl(LINKS.wiktionary, page.title)}
    blankInput={INPUT_NAMES.word}
    note={page.hasEntry === false ? 'no entry' : undefined}
  />
{/snippet}

{#snippet candidateList(candidates: DictionaryCandidate[])}
  <ul class="grid gap-2 sm:grid-cols-2">
    {#each candidates as candidate (candidate.id)}
      <li class="grid">
        <button
          type="button"
          class="grid gap-1 rounded-lg px-4 py-2 text-start"
          onclick={() => onpick(candidate)}
        >
          <span class="flex flex-wrap items-baseline gap-x-3"> {@render headline(candidate)} </span>
          {#if candidate.definitions[0] !== undefined}
            <span class="line-clamp-2 text-sm">{candidate.definitions[0]}</span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet lookingUp()}
  <p class="hint">Looking up <bdi lang="he">{word.trim()}</bdi> on Wiktionary…</p>
{/snippet}

<section aria-label="Dictionary">
  {#if picked !== undefined}
    <div class="space-y-2 rounded-lg border border-sky-800 bg-sky-950/40 px-4 py-3">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span class="text-sm text-taupe-400">
          {editing ? 'Filled in the blanks from Wiktionary:' : 'Filled in from Wiktionary:'}
        </span>
        {@render headline(picked)}
        <span class="ms-auto flex flex-wrap items-center gap-2">
          {@render wiktionaryLink(undefined)}
          <button type="button" class="text-sm" onclick={onunpick}>Undo and choose another</button>
        </span>
      </div>
    </div>
  {:else if lookup !== undefined}
    {#await lookup}
      {@render lookingUp()}
    {:then result}
      {#if result === undefined}
        {@render lookingUp()}
      {:else}
        {#if result.candidates.length === 0}
          <p class="flex flex-wrap items-center gap-2">
            <span class="hint">
              Wiktionary has no entry for <bdi lang="he">{word.trim()}</bdi>. Choose a part of
              speech below and fill in the rest yourself.
            </span>
            {@render wiktionaryLink(result)}
          </p>
        {:else}
          {#if editing}
            <!-- The link stays outside, so it is there while the entries are collapsed. The entries
                 need a width of their own, so in a narrow window the link wraps under them. -->
            <div class="flex flex-wrap items-start gap-x-3 gap-y-1">
              <details class="min-w-64 flex-1" bind:open>
                <summary class="cursor-pointer font-medium">{summary(result)}</summary>
                <p class="hint my-2">
                  Picking an entry keeps everything already filled in. Where Wiktionary differs, you
                  can choose its value beside the input.
                </p>
                {@render candidateList(result.candidates)}
              </details>
              {@render wiktionaryLink(result)}
            </div>
          {:else}
            <p class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="font-medium">
                {#if result.match === 'exact'}
                  Which <bdi lang="he">{word.trim()}</bdi> do you mean? Pick one to start from
                  Wiktionary.
                {:else}
                  Wiktionary has no entry spelled <bdi lang="he">{word.trim()}</bdi>. Did you mean
                  one of these?
                {/if}
              </span>
              {@render wiktionaryLink(result)}
            </p>
            {@render candidateList(result.candidates)}
          {/if}
        {/if}
      {/if}
    {:catch error}
      {@const details = errorDetails(error)}
      <p class="flex flex-wrap items-center gap-2">
        <span role="alert" class="text-red-400">{errorMessage(error)}</span>
        {#if details !== undefined}
          <CopyDetails {details} />
        {/if}
        {@render wiktionaryLink(undefined)}
      </p>
    {/await}
  {/if}
</section>
