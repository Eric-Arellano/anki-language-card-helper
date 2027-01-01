<script lang="ts">
import type {
  NewFromClaude as Origin,
  swappableDefinitionWording,
  swappableRewording,
} from '@anki-hebrew/card/meanings/claudes-wording.ts';
import { type PrepositionNote, prepositionLabel } from '@anki-hebrew/card/meanings/line.ts';
import LinkButton from '../ui/LinkButton.svelte';
import NewFromClaude from './NewFromClaude.svelte';

let {
  combined,
  onseparate,
  origin,
  definitionWording,
  onswap,
  rewording,
  onreword,
  note,
}: {
  // The definitions of Wiktionary's that Claude combined into the meaning, if it did.
  combined: readonly string[];
  onseparate: () => void;
  // Where the meaning came from, if Claude made a new line for it.
  origin: Origin | undefined;
  definitionWording: ReturnType<typeof swappableDefinitionWording>;
  onswap: () => void;
  // For a meaning the learner worded: Claude's wording, or theirs once the meaning uses Claude's.
  rewording: ReturnType<typeof swappableRewording>;
  onreword: () => void;
  note: PrepositionNote | undefined;
} = $props();
</script>

{#snippet swappable(source: string, english: string, onuse: () => void)}
  <p class="hint">
    {source}: “<bdi class="break-words" lang="en">{english}</bdi>” ·
    <LinkButton aria-label="Use this wording: {english}" onclick={onuse}>Use this</LinkButton>
  </p>
{/snippet}

<!-- Wiktionary's words are isolated, since a definition can quote Hebrew. -->
{#if combined.length > 0}
  <div class="hint">
    <p>
      Combines {combined.length} of Wiktionary’s meanings ·
      <LinkButton data-regroup onclick={onseparate}>Separate</LinkButton>
    </p>
    <ul class="list-disc ps-5">
      {#each combined as definition (definition)}
        <li><bdi lang="en">{definition}</bdi></li>
      {/each}
    </ul>
  </div>
{/if}
{#if origin !== undefined}
  <NewFromClaude from={origin.from} />
{/if}
{#if definitionWording !== undefined}
  {@const source = definitionWording.source === 'claude' ? 'Claude' : 'Wiktionary'}
  {@render swappable(
    definitionWording.isEdited ? `${source}, with your edits` : source,
    definitionWording.english,
    onswap,
  )}
{/if}
{#if rewording !== undefined}
  {@render swappable(
    rewording.source === 'claude' ? 'Claude' : 'Yours',
    rewording.english,
    onreword,
  )}
{/if}
{#if note !== undefined}
  <p class="hint">
    {#if note.instead !== undefined}
      Claude would choose “<bdi lang={note.instead === 'none' ? 'en' : 'he'}
        >{prepositionLabel(note.instead)}</bdi
      >”.
    {/if}
    {note.text}
  </p>
{/if}
