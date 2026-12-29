<script lang="ts">
import { onMount } from 'svelte';
import { chooseStudyTime, fetchStudyTime, type StudyTime } from '#lib/api/anki.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import Section from '../ui/Section.svelte';

// Called once Anki has answered, or failed to.
let { onread }: { onread?: () => void } = $props();

// `null` before there is a deck to study, when a newcomer couldn't yet say how long to spend on it.
let studyTime: StudyTime | null = $state.raw(null);

// What came of the last click.
type Outcome = { kind: 'none' } | { kind: 'saved' } | Failure;
let outcome: Outcome = $state.raw({ kind: 'none' });

const id = $props.id();
// In a closure, since at the top level TypeScript narrows `studyTime` to its initial value.
const inUse = $derived.by(() => studyTime?.inUse);
const chosenMinutes = $derived(inUse?.kind === 'choice' ? inUse.minutes : undefined);
const limits = $derived.by(() =>
  inUse?.kind === 'ownNumbers'
    ? inUse
    : studyTime?.choices.find(({ minutes }) => minutes === chosenMinutes),
);

// Read each time Settings opens, because the learner may have changed the numbers in Anki since.
async function read() {
  try {
    studyTime = await fetchStudyTime();
  } catch (error) {
    outcome = describeFailure("The card helper couldn't read your study time from Anki.", error);
  }
  onread?.();
}

onMount(read);

// Shown at once, and put back if Anki can't save it.
async function choose(minutes: number) {
  if (studyTime === null) return;
  const before = studyTime;
  outcome = { kind: 'none' };
  studyTime = { ...before, inUse: { kind: 'choice', minutes } };
  try {
    await chooseStudyTime(minutes);
    outcome = { kind: 'saved' };
  } catch (error) {
    studyTime = before;
    outcome = describeFailure("The card helper couldn't change your study time.", error);
  }
}

function countCards(count: number, kind: string): string {
  return `${count} ${kind}${count === 1 ? 'card' : 'cards'}`;
}
</script>

{#snippet chip(label: string, value: number | undefined)}
  <label class="chip choice-chip">
    <input
      type="radio"
      class="sr-only"
      name="{id}-minutes"
      {value}
      checked={value === chosenMinutes}
      onchange={() => value !== undefined && choose(value)}
    >
    {label}
  </label>
{/snippet}

{#if studyTime !== null || outcome.kind === 'failed'}
  <Section title="Study time">
    {#if studyTime !== null && limits !== undefined}
      <fieldset class="flex flex-wrap items-center gap-2">
        <legend class="field-label mb-1">About how long do you want to study each day?</legend>
        {#each studyTime.choices as { minutes } (minutes)}
          {@render chip(`${minutes} minutes`, minutes)}
        {/each}
        {#if inUse?.kind === 'ownNumbers'}
          {@render chip('As set in Anki', undefined)}
        {/if}
      </fieldset>
      <div class="max-w-2xl space-y-2">
        <p aria-live="polite">
          Each day, Anki will show you up to {countCards(limits.newCards, 'new ')}, and bring back
          up to {countCards(limits.reviews, '')} you've studied before.
        </p>
        <p class="hint">
          Most words make three cards. Your first few months will take less time, because fewer
          cards come back. If you fall behind, Anki will hold back new cards until you catch up.
        </p>
      </div>
    {/if}
    <div class="text-sm empty:-mt-4" aria-live="polite">
      {#if outcome.kind === 'saved'}
        <p class="text-green-400">✓ Saved in Anki.</p>
      {:else if outcome.kind === 'failed'}
        <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
      {/if}
    </div>
  </Section>
{/if}
