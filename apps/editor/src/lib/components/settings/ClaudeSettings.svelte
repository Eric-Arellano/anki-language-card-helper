<script module lang="ts">
import type { KeyCheck, KeyNotSaved } from '#lib/api/claude.ts';

// Where the saved key stands. `unchecked` is one that nothing here has asked Anthropic about, such as
// one whose check failed.
type SavedKey = 'unchecked' | 'checking' | 'justSaved' | KeyCheck;

const SAVED_KEY_STATUSES: Record<SavedKey, { text: string; color?: string }> = {
  unchecked: { text: 'Your key is saved.' },
  checking: { text: 'Checking your key…', color: 'text-taupe-400' },
  justSaved: { text: '✓ Your key worked, so Claude is on.', color: 'text-green-400' },
  accepted: { text: '✓ Your key works.', color: 'text-green-400' },
  refused: { text: "Your key doesn't work anymore.", color: 'text-red-400' },
  // Neither says anything is wrong with the key.
  unreachable: {
    text: "Your key is saved, but Anthropic didn't answer when Anki checked the key. Make sure you're online.",
  },
  unclear: { text: "Your key is saved, but Anthropic couldn't check the key just now." },
};

const NOT_SAVED_MESSAGES: Record<KeyNotSaved, string> = {
  notAKey: "What you pasted isn't a key. Copy the whole key, then paste the key again.",
  refused:
    "Anthropic didn't accept the key you pasted. Copy the whole key and paste the key again, or create a new key.",
  unreachable:
    "Anthropic didn't answer, so Anki couldn't check the key you pasted. Make sure you're online, then click “Save key” again.",
  unclear:
    "Anthropic couldn't check the key you pasted. Wait a minute, then click “Save key” again.",
};
</script>

<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { onDestroy, onMount, tick } from 'svelte';
import { checkSavedKey, removeKey, saveKey } from '#lib/api/claude.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import { describeFailure, type Failure } from '#lib/problem.ts';
import { CLAUDE_PAGE_URL } from '#lib/site.ts';
import ErrorMessage from '../ui/ErrorMessage.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';
import Section from '../ui/Section.svelte';
import Spinner from '../ui/Spinner.svelte';

let {
  access,
  onchange,
}: {
  access: ClaudeAccess;
  // Called with what a key saved, removed or checked here changes. A save under way still calls it
  // once Settings has closed.
  onchange: (access: ClaudeAccess) => void;
} = $props();

// What came of the last click, unless `savedKey` says it.
type Outcome =
  | { kind: 'none' }
  | { kind: 'saving' }
  | { kind: 'notSaved'; why: KeyNotSaved }
  | { kind: 'replacedAnother' }
  | { kind: 'removed' }
  | Failure;

let savedKey: SavedKey = $state('unchecked');
let outcome: Outcome = $state.raw({ kind: 'none' });
let pasted = $state('');
let replacing = $state(false);
let keyInput: HTMLInputElement | undefined = $state();

const id = $props.id();
const hasKey = $derived(access.kind !== 'noKey');
// In a closure, since at the top level TypeScript narrows `outcome` to its initial value.
const saving = $derived.by(() => outcome.kind === 'saving');
// A key that works is rarely replaced, so its form waits behind a button.
const needsKey = $derived(access.kind === 'noKey' || access.kind === 'keyRefused');
const status = $derived(SAVED_KEY_STATUSES[savedKey]);

// Asked each time Settings opens, because the key may have been deleted in the Console since.
async function check() {
  if (!hasKey) return;
  savedKey = 'checking';
  try {
    const result = await checkSavedKey();
    // The learner may have replaced or removed the key meanwhile, or left.
    if (savedKey !== 'checking') return;
    savedKey = result ?? 'unchecked';
    if (result === null) onchange({ kind: 'noKey' });
    else if (result === 'refused') onchange({ kind: 'keyRefused' });
    // Not after a spend limit, which a key that works says nothing of.
    else if (result === 'accepted' && access.kind === 'keyRefused') onchange({ kind: 'ready' });
  } catch (error) {
    if (savedKey !== 'checking') return;
    savedKey = 'unchecked';
    // A save under way still says so, and will say what comes of it.
    if (!saving) outcome = describeFailure("The card helper couldn't check your key.", error);
  }
}

onMount(check);
onDestroy(() => (savedKey = 'unchecked'));

async function toggleReplacing() {
  replacing = !replacing;
  // What came of a key pasted before says nothing once its form closes.
  pasted = '';
  outcome = { kind: 'none' };
  await tick();
  keyInput?.focus();
}

async function save(event: SubmitEvent) {
  event.preventDefault();
  outcome = { kind: 'saving' };
  try {
    const result = await saveKey(pasted);
    if (result.kind !== 'saved') {
      outcome = { kind: 'notSaved', why: result.kind };
      return;
    }
    pasted = '';
    replacing = false;
    savedKey = 'justSaved';
    outcome = { kind: result.replacedAnother ? 'replacedAnother' : 'none' };
    onchange({ kind: 'ready' });
  } catch (error) {
    outcome = describeFailure("The card helper couldn't save your key.", error);
  }
}

async function remove() {
  try {
    await removeKey();
    savedKey = 'unchecked';
    replacing = false;
    outcome = { kind: 'removed' };
    onchange({ kind: 'noKey' });
  } catch (error) {
    outcome = describeFailure("The card helper couldn't remove your key.", error);
  }
}
</script>

{#snippet consoleLink()}
  <NewTabLink class="link" href="https://platform.claude.com/keys/api-keys"
    >Claude Console</NewTabLink
  >
{/snippet}

{#snippet keyButtons()}
  {#if !needsKey}
    <button
      type="button"
      class="text-sm"
      aria-expanded={replacing}
      disabled={saving}
      onclick={toggleReplacing}
    >
      Replace key
    </button>
  {/if}
  <button type="button" class="text-sm" disabled={saving} onclick={remove}>Remove key</button>
{/snippet}

<Section title="Claude" actions={hasKey ? keyButtons : undefined}>
  {#if hasKey}
    <p role="status" class={['max-w-2xl', status.color]}>{status.text}</p>
  {:else}
    <div class="max-w-2xl space-y-2">
      <p>
        Claude is optional. Claude can improve a word's meanings, write examples, and check your
        Hebrew before you add the word. You pay Anthropic, the company that makes Claude,
        {CLAUDE_CALL_COST} for each click.
      </p>
      <p>
        To turn Claude on, you need a key, which is like a password.
        <NewTabLink class="link" href={CLAUDE_PAGE_URL}>See how to get a key</NewTabLink>. Then
        paste the key below, and click “Save key”.
      </p>
    </div>
  {/if}

  {#if needsKey || replacing}
    {#if hasKey}
      <p class="hint">
        <NewTabLink class="link" href={CLAUDE_PAGE_URL}>Create a new key</NewTabLink>. Then paste
        the new key below.
      </p>
    {/if}
    <form class="grid gap-1" onsubmit={save}>
      <label class="field-label" for="{id}-key">{hasKey ? 'New key' : 'Claude key'}</label>
      <div class="flex flex-wrap gap-2">
        <!-- Read-only during a check, since disabling the input would take its focus. -->
        <input
          id="{id}-key"
          type="password"
          class="max-w-md grow basis-64"
          placeholder={hasKey ? 'Paste your new key' : 'Paste your key'}
          autocomplete="off"
          readonly={saving}
          aria-describedby="{id}-outcome"
          bind:this={keyInput}
          bind:value={pasted}
        >
        <button
          type="submit"
          class="button-primary inline-flex items-center gap-2"
          disabled={saving || pasted.trim() === ''}
          aria-busy={saving}
        >
          {#if saving}
            <Spinner class="border-white/30 border-t-white" />
          {/if}
          Save key
        </button>
      </div>
    </form>
  {/if}
  <div id="{id}-outcome" class="max-w-2xl text-sm text-taupe-300 empty:-mt-4" aria-live="polite">
    {#if outcome.kind === 'saving'}
      <p class="text-taupe-400">Checking the key you pasted…</p>
    {:else if outcome.kind === 'notSaved'}
      <p class="text-red-400">{NOT_SAVED_MESSAGES[outcome.why]}</p>
    {:else if outcome.kind === 'replacedAnother'}
      <p>You can now delete your old key in the {@render consoleLink()}.</p>
    {:else if outcome.kind === 'removed'}
      <p>
        Claude is off. If you won't use your key again, delete the key in the
        {@render consoleLink()}.
      </p>
    {:else if outcome.kind === 'failed'}
      <ErrorMessage lead={outcome.lead} problem={outcome.problem} />
    {/if}
  </div>
</Section>
