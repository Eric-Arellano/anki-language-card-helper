<script lang="ts">
import type { ClaudeAccess, ClaudeOff } from '@anki-hebrew/claude/client.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import LinkButton from '../ui/LinkButton.svelte';
import NewTabLink from '../ui/NewTabLink.svelte';

let {
  access,
  onturnon,
  onsettings,
}: {
  access: ClaudeAccess;
  // Called once the learner has fixed what turned Claude off. If they haven't, the next thing they
  // ask Claude turns Claude off again.
  onturnon?: () => void;
  onsettings?: () => void;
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
      Claude could improve meanings, write examples, and check words, for
      {CLAUDE_CALL_COST} a click. Set up Claude in
      <LinkButton onclick={onsettings}>Settings</LinkButton>.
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
        Claude is off because Anthropic refused your Claude key. Adding and saving still work. To
        use another key, open <LinkButton onclick={onsettings}>Settings</LinkButton>.
      {:else if access.kind === 'noCredit'}
        Claude is off because the Anthropic account is out of credit. Adding and saving still work.
        <NewTabLink class="link" href="https://platform.claude.com/settings/billing"
          >Add credit</NewTabLink
        >, then click “Turn on Claude”.
      {:else if access.limit === 'own'}
        Claude is off because the Anthropic account reached its spend limit. Adding and saving still
        work.
        <NewTabLink class="link" href="https://platform.claude.com/settings/spend-limits"
          >Raise the limit</NewTabLink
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
