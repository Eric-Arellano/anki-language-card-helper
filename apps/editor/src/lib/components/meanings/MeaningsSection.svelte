<script lang="ts">
import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import { showsNothingNew, withMeaningsImproved } from '@anki-hebrew/card/ai/improved-meanings.ts';
import {
  isAboutSameWord,
  lacksPreposition,
  type MeaningsAnswered,
  meaningsAnswered,
  meaningsImprovement,
  meaningsRequest,
} from '@anki-hebrew/card/ai/meanings-request.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import {
  withDefinitionsOffered,
  withoutRepeatedOffers,
} from '@anki-hebrew/card/meanings/edit-list.ts';
import {
  isOffered,
  type MeaningLine,
  type VerbPrepositions,
} from '@anki-hebrew/card/meanings/line.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { tick } from 'svelte';
import { askForMeanings } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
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
  pointed,
  partOfSpeech,
  meanings = $bindable(),
  held,
  prepositions,
  deckWords,
  lookup,
  claudeReady,
  onclaudeoff,
}: {
  word: string;
  pointed: string;
  partOfSpeech: PartOfSpeech | undefined;
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // Present for a verb.
  prepositions: VerbPrepositions | undefined;
  // The deck's other words for the meanings, which the card names.
  deckWords: DeckWords;
  // Whose entry Claude is asked with.
  lookup: Pick<WordLookup, 'picked' | 'entryToAskWith'>;
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });
// Claude's last answer, and whether it gave the learner anything to look at.
let last: { answered: MeaningsAnswered; nothingNew: boolean } | undefined = $state.raw();
const improvement = $derived(
  meaningsImprovement({ word, pointed, partOfSpeech, meanings, answered: last?.answered }),
);

function requestWith(lines: readonly MeaningLine[], entry: DictionaryCandidate | undefined) {
  return partOfSpeech && meaningsRequest({ partOfSpeech, word, pointed, meanings: lines }, entry);
}

async function improve(): Promise<string | undefined> {
  const entry = await lookup.entryToAskWith();
  // The definitions of an entry the learner didn't pick aren't in the list yet.
  function withEntry(lines: readonly MeaningLine[]) {
    return lookup.picked === undefined && entry !== undefined
      ? withDefinitionsOffered(lines, entry.definitions)
      : lines;
  }
  const request = requestWith(withEntry(meanings), entry);
  if (request === undefined) return undefined;
  const answer = await askForMeanings(request);
  const now = requestWith(meanings, lookup.picked?.candidate ?? entry);
  if (now === undefined || !isAboutSameWord(request, now)) {
    return (
      'You changed the word while Claude was answering. ' +
      'Click “Improve with Claude” to ask about the new one.'
    );
  }
  const before = $state.snapshot(meanings);
  const improved = withMeaningsImproved(withEntry(meanings), request, answer.meanings);
  await replaceLines(
    lookup.picked === undefined && entry !== undefined ? withoutRepeatedOffers(improved) : improved,
  );
  last = {
    answered: meaningsAnswered(request, meanings),
    nothingNew: showsNothingNew(before, meanings),
  };
  return partOfSpeech !== undefined && lacksPreposition(partOfSpeech, meanings)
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
  if (focused instanceof HTMLElement && document.activeElement === document.body) focused.focus();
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
    {#if claudeReady}
      <ClaudeButton
        label="Improve with Claude"
        title={partOfSpeech === 'verb'
          ? 'Claude shortens Wiktionary’s wording, suggests changes to yours, fills in the prepositions, and may add meanings. You choose what to keep.'
          : 'Claude shortens Wiktionary’s wording, and suggests changes to yours. You choose what to keep.'}
        cost={meaningsCost(partOfSpeech)}
        blocker={improvement.kind === 'blocked' ? improvement.reason : undefined}
        done={improvement.kind === 'done'
          ? last?.nothingNew
            ? 'Claude suggested no changes'
            : 'Improved by Claude'
          : undefined}
        status={call.status}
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
  <MeaningsInput bind:meanings {held} {prepositions} deckWords={deckWords.others} />
  {#if deckWords.problem !== undefined}
    <ErrorMessage
      lead="The card helper couldn't search your deck for other words with the same English."
      problem={deckWords.problem}
    />
  {/if}
  {#if prepositions !== undefined}
    <PrepositionHelp {word} {claudeReady} suggested={prepositions.suggested} />
  {/if}
</Section>
