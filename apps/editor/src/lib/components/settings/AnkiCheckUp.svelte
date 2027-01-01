<script module lang="ts">
import type { Fix } from '#lib/api/anki/check-up.ts';

const FIXED_MESSAGES: Record<Fix, string> = {
  fsrs: '✓ FSRS is on.',
  deckOptions: "✓ The card helper's options are on.",
};

const FAILED_LEADS: Record<Fix, string> = {
  fsrs: "The card helper couldn't turn on FSRS.",
  deckOptions: "The card helper couldn't change your deck options.",
};
</script>

<script lang="ts">
import { onMount, type Snippet } from 'svelte';
import { type CheckUp, fetchCheckUp, fixInAnki } from '#lib/api/anki/check-up.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
import { HELP_PAGE_URL } from '#lib/site.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';
import Section from '../ui/Section.svelte';

// Called once Anki has answered, or failed to.
let { onread }: { onread?: () => void } = $props();

// `null` before the learner's first word, which sets Anki up.
let checkUp: CheckUp | null = $state.raw(null);

// What came of the last click.
type Outcome = { kind: 'none' } | { kind: 'fixing' } | { kind: 'fixed'; fix: Fix } | Failure;
let outcome: Outcome = $state.raw({ kind: 'none' });

const fixing = $derived.by(() => outcome.kind === 'fixing');
const problems = $derived.by(() =>
  checkUp !== null &&
  (checkUp.fsrsIsOff || checkUp.decksOnDefault.length > 0 || checkUp.wordsApart.length > 0)
    ? checkUp
    : null,
);

// Read each time Settings opens, because the learner may have changed Anki since.
async function read() {
  try {
    checkUp = await fetchCheckUp();
  } catch (error) {
    outcome = describeFailure("The card helper couldn't check how Anki is set up.", error);
  }
  onread?.();
}

onMount(read);

async function fix(name: Fix) {
  outcome = { kind: 'fixing' };
  try {
    checkUp = await fixInAnki(name);
    outcome = { kind: 'fixed', fix: name };
  } catch (error) {
    outcome = describeFailure(FAILED_LEADS[name], error);
  }
}
</script>

<!-- The heading says what goes wrong for the learner. The button wraps under the text in a narrow
     window, rather than squeezing it. -->
{#snippet problem(title: string, detail: string, action: Snippet)}
  <div
    class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-amber-950/40 px-4 py-3"
  >
    <div class="min-w-64 flex-1 space-y-1">
      <h3>{title}</h3>
      <p class="max-w-2xl text-sm text-taupe-300">{detail}</p>
    </div>
    {@render action()}
  </div>
{/snippet}

{#snippet fixButton(name: Fix, label: string)}
  <button type="button" class="shrink-0" disabled={fixing} onclick={() => fix(name)}>
    {label}
  </button>
{/snippet}

<!-- Nothing while Anki is fine, except to say that a click just fixed it. -->
{#if problems !== null || outcome.kind === 'fixed' || outcome.kind === 'failed'}
  <Section title="Anki setup">
    <!-- First, since the problem that a click fixed is gone from below. -->
    <div class="empty:mb-0" aria-live="polite">
      {#if outcome.kind === 'fixed'}
        <p class="text-green-400">{FIXED_MESSAGES[outcome.fix]}</p>
      {:else if outcome.kind === 'failed'}
        <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
      {/if}
    </div>
    {#if problems !== null}
      <p class="flex items-center gap-2 text-amber-300">
        <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-amber-400"></span>
        Anki isn't fully set up for your cards.
      </p>
      {#if problems.fsrsIsOff}
        {#snippet action()}
          {@render fixButton('fsrs', 'Turn on FSRS')}
        {/snippet}
        {@render problem(
          "Anki uses its older way to choose when you'll see each card.",
          "Anki's newer way is FSRS, which may help you remember more in the same study time. FSRS will work on all your decks, not only “Hebrew”. Each card will still come back on the day Anki already chose, and FSRS will choose the days after that.",
          action,
        )}
      {/if}
      {#if problems.decksOnDefault.length > 0}
        {@const decks = problems.decksOnDefault.map((name) => `“${name}”`).join(' and ')}
        {@const have = problems.decksOnDefault.length > 1 ? 'decks have' : 'deck has'}
        {#snippet action()}
          {@render fixButton('deckOptions', "Use the card helper's options")}
        {/snippet}
        {@render problem(
          'You may see several cards of one word on the same day.',
          `Your ${decks} ${have} Anki's “Default” options. The card helper's options spread a word's cards over several days. Your study time will stay the same.`,
          action,
        )}
      {/if}
      {#each problems.wordsApart as { noteType, words } (noteType)}
        {#snippet action()}
          <NewTabLink class="link" href={HELP_PAGE_URL}>See how to fix your words</NewTabLink>
        {/snippet}
        {@render problem(
          `The card helper can't find or edit ${words} of your words.`,
          `Anki files ${words === 1 ? 'that word' : 'those words'} under “${noteType}” instead of “Hebrew”. Anki does so when you make a word of your own before you add a deck that someone sent you.`,
          action,
        )}
      {/each}
    {/if}
  </Section>
{/if}
