<script lang="ts">
import type { Attachment } from 'svelte/attachments';
import { CHECK_COST } from '#lib/claude-cost.ts';
import { shortcutKeys } from '#lib/shortcut.ts';
import ClaudeCost from '../ui/ClaudeCost.svelte';

// A button of the save bar that asks Claude, answers the bar's shortcut, or both.
let {
  label,
  primary = false,
  asksClaude = false,
  hasShortcut = false,
  disabled = false,
  title,
  onmount,
  onclick,
}: {
  label: string;
  primary?: boolean;
  // Shows what a check costs. It may change while the button has focus, since Claude can turn off.
  asksClaude?: boolean;
  // Whether Cmd+Enter does what a click does. `SaveBar` listens for the keys.
  hasShortcut?: boolean;
  disabled?: boolean;
  title?: string;
  // Runs again whenever a new function is passed.
  onmount?: Attachment<HTMLButtonElement>;
  onclick: () => void;
} = $props();

const id = $props.id();
</script>

<button
  type="button"
  class={primary ? 'button-primary' : undefined}
  {disabled}
  {title}
  aria-describedby={asksClaude ? `${id}-cost` : undefined}
  aria-keyshortcuts={hasShortcut ? 'Meta+Enter Control+Enter' : undefined}
  {@attach onmount}
  {onclick}
>
  {label}
  {#if asksClaude}
    <ClaudeCost id="{id}-cost" cost={CHECK_COST} />
  {/if}
  {#if hasShortcut}
    <!-- Out of the button's name, as the cost is, since `aria-keyshortcuts` names the keys. -->
    <kbd aria-hidden="true" class="border-white/30 bg-transparent text-xs text-white/80">
      {shortcutKeys('Enter', navigator.userAgent)}
    </kbd>
  {/if}
</button>
