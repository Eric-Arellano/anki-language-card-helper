<script lang="ts">
import type { Snippet } from 'svelte';
import { focusOnMount } from '#lib/focus-on-mount.ts';

// Asks before something the learner chose loses what they typed and haven't saved.
let {
  action,
  confirmLabel,
  onconfirm,
  oncancel,
}: {
  // What they chose, which opens the sentence, like “Starting a new word”.
  action: Snippet;
  confirmLabel: string;
  onconfirm: () => void;
  oncancel: () => void;
} = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
  <p role="alert" class="me-2">{@render action()} would replace what you've typed here.</p>
  <!-- Focused, so a second Enter is a deliberate one. -->
  <button type="button" class="button-primary" {@attach focusOnMount} onclick={onconfirm}>
    {confirmLabel}
  </button>
  <button type="button" onclick={oncancel}>Cancel</button>
</div>
