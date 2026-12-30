<script lang="ts">
import { withMeaningsImproved } from '@anki-hebrew/card/ai/improved-meanings.ts';
import { canImproveMeanings, isAboutSameWord } from '@anki-hebrew/card/ai/meanings-request.ts';
import type { MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import {
  isOffered,
  type MeaningLine,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { tick } from 'svelte';
import { askForMeanings } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import Section from '../ui/Section.svelte';
import type { DeckWords } from './deck-words.svelte.ts';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
  deckWords,
  claudeRequest,
  onclaudeoff,
}: {
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // Present for a verb.
  prepositions: VerbPrepositions | undefined;
  // The deck's other words for the meanings, which the card names.
  deckWords: DeckWords;
  // What “Improve with Claude” would ask, once there is a part of speech and while Claude is ready.
  claudeRequest: MeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });

async function improve(request: MeaningsRequest): Promise<string> {
  const answer = await askForMeanings(request);
  if (claudeRequest === undefined || !isAboutSameWord(request, claudeRequest)) {
    return (
      'You changed the word while Claude was answering. ' +
      'Click “Improve with Claude” to ask about the new one.'
    );
  }
  await replaceLines(withMeaningsImproved(meanings, request, answer.meanings));
  // Seen only while the button still shows, since it goes once Claude has nothing left to do.
  return (
    'Claude left a meaning without a preposition. ' +
    'Click “Improve with Claude” to ask again, or leave “Not sure”.'
  );
}

// The learner may be typing in the list when Claude answers. A typed line is keyed by its object, so
// Claude's changes go into the object already there, which keeps its row. The browser drops the
// focus from a row that moves, so it goes back.
async function replaceLines(improved: MeaningLine[]) {
  const focused = document.activeElement;
  const typed = meanings.filter((line) => !isOffered(line));
  const typedImproved: MeaningLine[] = improved.filter((line) => !isOffered(line));
  meanings = improved.map((line) => {
    const before = typed[typedImproved.indexOf(line)];
    return before === undefined ? line : Object.assign(before, line);
  });
  await tick();
  if (focused instanceof HTMLElement && focused !== document.activeElement) focused.focus();
}
</script>

<Section
  title="Meanings"
  required
  description={meanings.some(isOffered)
    ? 'Your Anki card will teach the meanings you check or type.'
    : undefined}
>
  {#snippet actions()}
    {#if claudeRequest !== undefined &&
      (call.status.kind === 'asking' || canImproveMeanings(meanings, claudeRequest.partOfSpeech))}
      <ClaudeButton
        label="Improve with Claude"
        title={claudeRequest.partOfSpeech === 'verb'
          ? 'Claude shortens the wording, fills in the prepositions, and may add meanings. You choose which ones to keep.'
          : 'Claude shortens the wording. You choose which meanings to keep.'}
        blocker={claudeRequest.word === '' ? 'Type the word first.' : undefined}
        status={call.status}
        failure="Claude couldn't improve the meanings."
        onclick={() => call.run(() => improve(claudeRequest))}
      />
    {/if}
  {/snippet}
  <MeaningsInput bind:meanings {held} {prepositions} deckWords={deckWords.others} />
  {#if deckWords.problem !== undefined}
    <ErrorMessage
      lead="The card helper couldn't search your deck for other words with the same English."
      problem={deckWords.problem}
    />
  {/if}
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
</Section>
