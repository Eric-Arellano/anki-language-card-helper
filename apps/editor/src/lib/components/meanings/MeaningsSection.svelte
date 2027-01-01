<script lang="ts">
import { withMeaningsImproved } from '@anki-hebrew/card/ai/improved-meanings.ts';
import {
  type MeaningsAnswered,
  type MeaningsOutcome,
  meaningsAnswered,
  meaningsImprovement,
} from '@anki-hebrew/card/ai/meanings-improvement.ts';
import { isAboutSameWord, meaningsRequest } from '@anki-hebrew/card/ai/meanings-request.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import {
  withDefinitionsAppended,
  withoutRepeatedOffers,
} from '@anki-hebrew/card/meanings/edit-list.ts';
import {
  isOffered,
  type MeaningLine,
  meaningsOnCard,
  type VerbPrepositions,
  withRowToFill,
} from '@anki-hebrew/card/meanings/line.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { tick } from 'svelte';
import { askForMeanings } from '#lib/ai/ask.ts';
import { type ClaudeCallStatus, createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import { meaningsCost } from '#lib/claude-cost.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Section from '../ui/Section.svelte';
import type { WordLookup } from '../word/word-lookup.svelte.ts';
import type { DeckWords } from './deck-words.svelte.ts';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  word,
  wordPointed,
  partOfSpeech,
  meanings = $bindable(),
  held,
  deckWords,
  lookup,
  claudeReady,
  onclaudeoff,
}: {
  word: string;
  wordPointed: string;
  partOfSpeech: PartOfSpeech | undefined;
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // The deck's other words for the meanings, which the card names.
  deckWords: DeckWords;
  // Whose entry names a verb's prepositions, and is what Claude is asked with.
  lookup: Pick<WordLookup, 'picked' | 'entryToAskWith'>;
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

// A verb's every meaning can take a preposition. The dictionary names them for few verbs, and for the
// entry, not for a meaning.
const prepositions: VerbPrepositions | undefined = $derived.by(() => {
  if (partOfSpeech !== 'verb') return undefined;
  const entry = lookup.picked?.candidate;
  return { suggested: entry?.partOfSpeech === 'verb' ? entry.verb.prepositions : [] };
});

const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });
let answered: MeaningsAnswered | undefined = $state.raw();
const improvement = $derived(
  meaningsImprovement({ word, wordPointed, partOfSpeech, meanings, answered }),
);

const DONE: Record<MeaningsOutcome, string> = {
  improved: 'Improved by Claude',
  suggested: 'Claude suggested changes',
  unchanged: 'Claude suggested no changes',
};

// What a click does for the meanings listed, since only a picked entry lists Wiktionary's. A word in
// Anki may still have an entry that fits, which is looked for on the click.
const title = $derived.by(() => {
  const isVerb = partOfSpeech === 'verb';
  if (lookup.picked === undefined) {
    if (!isVerb && held !== undefined) {
      return 'Claude suggests clearer wording for your meanings, and may add meanings. You choose what to keep.';
    }
    return isVerb
      ? 'Claude suggests clearer wording, fills in missing prepositions, and may add meanings. You choose what to keep.'
      : 'Claude suggests clearer wording for your meanings. You choose what to keep.';
  }
  return isVerb
    ? 'Claude shortens Wiktionary’s wording, suggests changes to yours, fills in missing prepositions, and may add meanings. You choose what to keep.'
    : 'Claude shortens Wiktionary’s wording, and suggests changes to yours. You choose what to keep.';
});

// Worked out from the meanings rather than kept from the answer, so that it goes once the learner
// chooses the preposition.
const status: ClaudeCallStatus = $derived(
  call.status.kind === 'idle' && improvement.kind === 'prepositionMissing'
    ? {
        kind: 'answered',
        message:
          'A meaning still has no preposition. ' +
          'Click “Improve with Claude” to ask again, or leave “Not sure”.',
      }
    : call.status,
);

// What to ask about `entry`, and the lines to improve, which list its definitions even where the
// learner didn't pick it.
function askingWith(entry: DictionaryCandidate | undefined) {
  if (partOfSpeech === undefined) return undefined;
  const lines =
    lookup.picked === undefined
      ? withDefinitionsAppended(meanings, entry?.definitions ?? [])
      : meanings;
  return {
    lines,
    request: meaningsRequest({ partOfSpeech, word, wordPointed, meanings: lines }, entry),
  };
}

async function improve(): Promise<string | undefined> {
  // As they are now, since rewording one while Claude answers doesn't make it another word.
  const english = meaningsOnCard(meanings).map((meaning) => meaning.english);
  const asked = askingWith(await lookup.entryToAskWith(english))?.request;
  if (asked === undefined) return undefined;
  const answer = await askForMeanings(asked);
  // The entry is found again, since the learner may have undone the pick or changed the niqqud.
  const now = askingWith(await lookup.entryToAskWith(english));
  if (now === undefined || !isAboutSameWord(asked, now.request)) {
    return (
      'You changed the word while Claude was answering. ' +
      'Click “Improve with Claude” to ask about the new one.'
    );
  }
  const improved = withMeaningsImproved(now.lines, asked, answer.meanings, {
    isSaved: held !== undefined,
    isEntryPicked: lookup.picked !== undefined,
  });
  const listed = withRowToFill(
    lookup.picked === undefined ? withoutRepeatedOffers(improved) : improved,
  );
  // First, since `replaceLines` changes the typed lines in place.
  answered = meaningsAnswered(asked, meanings, listed);
  await replaceLines(listed);
  return undefined;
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
  if (focused instanceof HTMLElement && document.activeElement === document.body) focused.focus();
}
</script>

<Section title="Meanings" required>
  {#snippet actions()}
    {#if claudeReady}
      <ClaudeButton
        label="Improve with Claude"
        {title}
        cost={meaningsCost(partOfSpeech)}
        blocker={improvement.kind === 'blocked' ? improvement.reason : undefined}
        done={improvement.kind === 'done' ? DONE[improvement.outcome] : undefined}
        {status}
        failure="Claude couldn't improve the meanings."
        onclick={() => call.run(improve)}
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
  <MeaningsInput bind:meanings {held} {prepositions} deckWords={deckWords.others}>
    {#snippet help()}
      {#if prepositions !== undefined}
        <PrepositionHelp {word} {claudeReady} suggested={prepositions.suggested} />
      {/if}
    {/snippet}
  </MeaningsInput>
  {#if deckWords.problem !== undefined}
    <ErrorMessage
      lead="The card helper couldn't search your deck for other words with the same English."
      problem={deckWords.problem}
    />
  {/if}
</Section>
