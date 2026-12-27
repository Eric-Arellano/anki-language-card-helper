<script lang="ts">
import {
  canImproveMeanings,
  isAboutSameWord,
  withMeaningsImproved,
} from '@anki-hebrew/card/ai/meanings.ts';
import type { MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import {
  isOffered,
  type MeaningLine,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { tick } from 'svelte';
import { afterFailure, askForMeanings } from '#lib/ai/ask.ts';
import ClaudeButton, { type Asking } from '../ui/ClaudeButton.svelte';
import Section from '../ui/Section.svelte';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
  claudeRequest,
  onclaudeoff,
}: {
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // Present for a verb.
  prepositions: VerbPrepositions | undefined;
  // What “Improve with Claude” would ask, once there is a part of speech and while Claude is ready.
  claudeRequest: MeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

let asking: Asking = $state.raw({ kind: 'idle' });

async function improve(request: MeaningsRequest) {
  asking = { kind: 'asking' };
  try {
    const answer = await askForMeanings(request);
    if (claudeRequest === undefined || !isAboutSameWord(request, claudeRequest)) {
      asking = {
        kind: 'answered',
        message:
          'You changed the word while Claude was answering. ' +
          'Click “Improve with Claude” to ask about the new one.',
      };
      return;
    }
    await replaceLines(withMeaningsImproved(meanings, request, answer.meanings));
    // Seen only while the button still shows, since it goes once Claude has nothing left to do.
    asking = {
      kind: 'answered',
      message:
        'Claude left a meaning without a preposition. ' +
        'Click “Improve with Claude” to ask again, or leave “Not sure”.',
    };
  } catch (error) {
    const { failed, access } = afterFailure(error);
    asking = failed;
    if (access !== undefined) onclaudeoff?.(access);
  }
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
      (asking.kind === 'asking' || canImproveMeanings(meanings, claudeRequest.partOfSpeech))}
      <ClaudeButton
        label="Improve with Claude"
        title={claudeRequest.partOfSpeech === 'verb'
          ? 'Claude shortens the wording, fills in the prepositions, and may add meanings. You choose which ones to keep.'
          : 'Claude shortens the wording. You choose which meanings to keep.'}
        blocker={claudeRequest.word === '' ? 'Type the word first.' : undefined}
        {asking}
        failure="Claude couldn't improve the meanings."
        onclick={() => improve(claudeRequest)}
      />
    {/if}
  {/snippet}
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
</Section>
