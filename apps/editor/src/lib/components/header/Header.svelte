<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Problem } from '#lib/problem.ts';
import ConfirmReplace from '../ui/ConfirmReplace.svelte';
import ClaudeStatus from './ClaudeStatus.svelte';
import SetupProblem from './SetupProblem.svelte';

let {
  word,
  meanings,
  editing,
  canStartOver,
  replacesDraft,
  claude,
  onclaudeon,
  setupProblem,
  onrecheck,
  onnextcard,
}: {
  // The word being made, pointed once the draft has its niqqud, or blank before it is typed.
  word: string;
  meanings: readonly string[];
  // Whether the word is a note from Anki, rather than a new one.
  editing: boolean;
  // Offered for a word that opened filled in, and not one the learner is typing anew.
  canStartOver: boolean;
  // Whether starting over would lose something typed, so it asks first.
  replacesDraft: boolean;
  claude: ClaudeAccess;
  onclaudeon?: () => void;
  setupProblem: Problem | undefined;
  onrecheck: () => void;
  onnextcard?: () => void;
} = $props();

const titled = $derived(word.trim() !== '');
const label = $derived(editing ? 'Editing' : 'New word');
// Starts again whenever `replacesDraft` changes. A save leaves nothing to ask about, and typing after
// it must not bring the question back.
let confirming = $derived.by((): boolean => {
  void replacesDraft;
  return false;
});

function askToStartOver() {
  if (replacesDraft) confirming = true;
  else onnextcard?.();
}
</script>

<!-- Once there is a word, it is the page's headline, and what the page does steps back above it. -->
<header class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
    <hgroup class="grid gap-1">
      {#if titled}
        <h1 class="grid">
          <span class="text-xs font-semibold tracking-[0.2em] text-taupe-400 uppercase"
            >{label}</span
          >
          <bdi lang="he" class="text-5xl leading-tight font-normal text-taupe-50">{word}</bdi>
        </h1>
        {#if meanings.length > 0}
          <p class="text-lg text-taupe-400">{meanings.join('; ')}</p>
        {/if}
      {:else}
        <h1>{label}</h1>
      {/if}
    </hgroup>
    {#if canStartOver}
      {#if confirming}
        <ConfirmReplace
          confirmLabel="Replace and start"
          onconfirm={onnextcard}
          oncancel={() => (confirming = false)}
        >
          {#snippet action()}
            Starting a new word
          {/snippet}
        </ConfirmReplace>
      {:else}
        <button type="button" onclick={askToStartOver}>Start a new word</button>
      {/if}
    {/if}
  </div>
  <ClaudeStatus access={claude} onturnon={onclaudeon} />
  {#if setupProblem !== undefined}
    <SetupProblem problem={setupProblem} {onrecheck} />
  {/if}
</header>
