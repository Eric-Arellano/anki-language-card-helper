<script lang="ts">
import type { ClaudeAccess, ClaudeOff } from '@anki-hebrew/claude/client.ts';
import { isInsideAnki } from '#lib/api/bridge.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import { CLAUDE_PAGE_URL } from '#lib/site.ts';

let {
  access,
  onturnon,
}: {
  access: ClaudeAccess;
  // Called once the learner has fixed what turned Claude off. If they haven't, the next thing they
  // ask Claude turns Claude off again.
  onturnon?: () => void;
} = $props();

function canBeFixedInConsole(off: ClaudeOff): boolean {
  return off.kind === 'noCredit' || (off.kind === 'spendLimit' && off.limit === 'own');
}
</script>

<!-- Said once, here, rather than on each thing that would ask Claude, which the editor hides. -->
{#if access.kind === 'noKey'}
  <p class="ml-auto flex items-center gap-2 text-sm text-taupe-400">
    <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-taupe-500"></span>
    <!-- An offer, not a fault. -->
    <span>
      Claude is off. Claude could suggest hints and check each word, for {CLAUDE_CALL_COST} a click.
      <a class="link" href={CLAUDE_PAGE_URL} target="_blank" rel="noreferrer"
        >See how to set up Claude</a
      >.
    </span>
  </p>
{:else if access.kind !== 'ready'}
  <!-- A status, because it appears mid-card, when a click finds out. Only a limit the account set can
       be raised: Anthropic sets the others. It grows from a narrow basis, so in a narrow window it
       shares a line with the Anki dot. -->
  <div
    role="status"
    class="ml-auto flex max-w-md min-w-0 grow basis-64 items-center gap-2 text-sm text-amber-300"
  >
    <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-amber-400"></span>
    <p>
      {#if access.kind === 'keyRefused'}
        Claude is off because Anthropic refused the key this app uses. Adding and saving still work.
        {#if isInsideAnki()}
          To use another key, choose “Set up Claude for Hebrew card helper” in Anki's Tools menu.
        {:else}
          Ask whoever set up the app for you for a new key.
        {/if}
      {:else if access.kind === 'noCredit'}
        Claude is off because the Anthropic account is out of credit. Adding and saving still work.
        <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noreferrer"
          >Add credit</a
        >, then click “Turn on Claude”.
      {:else if access.limit === 'own'}
        Claude is off because the Anthropic account reached its spend limit. Adding and saving still
        work.
        <a href="https://platform.claude.com/settings/spend-limits" target="_blank" rel="noreferrer"
          >Raise the limit</a
        >, then click “Turn on Claude”.
      {:else if access.limit === 'tier'}
        Claude is off because the Anthropic account used up this month's allowance. Adding and
        saving still work, and Claude is back next month.
      {:else}
        Claude is off because the Anthropic account reached the spend limit in its contract. Adding
        and saving still work.
      {/if}
    </p>
    <!-- Rather than a reload, which would lose the word in progress and which Anki's window lacks. -->
    {#if canBeFixedInConsole(access)}
      <button type="button" class="shrink-0" onclick={onturnon}>Turn on Claude</button>
    {/if}
  </div>
{/if}
