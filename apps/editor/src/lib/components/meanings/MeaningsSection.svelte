<script lang="ts">
import { withMeaningsImproved } from '@anki-hebrew/card/ai/improved-meanings.ts';
import {
  isAboutSameWord,
  type MeaningsImprovement,
} from '@anki-hebrew/card/ai/meanings-request.ts';
import type { MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import {
  isOffered,
  type MeaningLine,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { tick } from 'svelte';
import { askForMeanings } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import { meaningsCost } from '#lib/claude-cost.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Section from '../ui/Section.svelte';
import type { DeckWords } from './deck-words.svelte.ts';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  word,
  meanings = $bindable(),
  held,
  prepositions,
  deckWords,
  improvement,
  claudeRequest,
  onclaudeoff,
}: {
  word: string;
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // Present for a verb.
  prepositions: VerbPrepositions | undefined;
  // The deck's other words for the meanings, which the card names.
  deckWords: DeckWords;
  // What is left for Claude to improve, while Claude is ready.
  improvement: MeaningsImprovement | undefined;
  // What “Improve with Claude” would ask, once there is a part of speech.
  claudeRequest: MeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });

async function improve(request: MeaningsRequest): Promise<string | undefined> {
  const answer = await askForMeanings(request);
  if (claudeRequest === undefined || !isAboutSameWord(request, claudeRequest)) {
    return (
      'You changed the word while Claude was answering. ' +
      'Click “Improve with Claude” to ask about the new one.'
    );
  }
  await replaceLines(withMeaningsImproved(meanings, request, answer.meanings));
  return improvement?.kind === 'possible'
    ? 'Claude left a meaning without a preposition. ' +
        'Click “Improve with Claude” to ask again, or leave “Not sure”.'
    : undefined;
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
    {#if improvement !== undefined}
      <ClaudeButton
        label="Improve with Claude"
        title={claudeRequest?.partOfSpeech === 'verb'
          ? 'Claude shortens Wiktionary’s wording, suggests changes to yours, fills in the prepositions, and may add meanings. You choose what to keep.'
          : 'Claude shortens Wiktionary’s wording, and suggests changes to yours. You choose what to keep.'}
        cost={meaningsCost(claudeRequest?.partOfSpeech)}
        blocker={improvement.kind === 'blocked' ? improvement.reason : undefined}
        done={improvement.kind === 'done' ? 'Improved by Claude' : undefined}
        status={call.status}
        failure="Claude couldn't improve the meanings."
        onclick={() => claudeRequest && call.run(() => improve(claudeRequest))}
      />
    {:else if prepositions !== undefined}
      <!-- Grammar links to Pealim too, but nothing there says that Pealim names prepositions. -->
      <ExternalLink
        label="Prepositions on {LINKS.pealim.label}"
        url={buildLinkUrl(LINKS.pealim, word)}
        blankInput={INPUT_NAMES.word}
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
    <PrepositionHelp
      {word}
      claudeReady={improvement !== undefined}
      suggested={prepositions.suggested}
    />
  {/if}
</Section>
