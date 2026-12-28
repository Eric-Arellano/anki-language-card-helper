<script lang="ts">
// A setting is a choice the learner makes once for every word, and that Anki has no place for. Daily
// limits and retention stay in Anki's deck options.
// *Rejected: the deck's name, because the site tells learners to click “Hebrew”.*

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { focusOnMount } from '#lib/focus-on-mount.ts';
import CardTypeSettings from './CardTypeSettings.svelte';
import ClaudeSettings from './ClaudeSettings.svelte';

let {
  claude,
  onclaudechange,
  cardTypesOff,
  oncardtypeschange,
  ondone,
}: {
  claude: ClaudeAccess;
  onclaudechange: (access: ClaudeAccess) => void;
  cardTypesOff: readonly OptionalCardType[];
  oncardtypeschange: (cardTypesOff: readonly OptionalCardType[]) => void;
  ondone: () => void;
} = $props();
</script>

<main class="mx-auto max-w-240 space-y-6 px-4 pt-4 pb-6">
  <header class="flex items-center justify-between gap-4">
    <!-- Focused, so a screen reader says where the learner now is. -->
    <h1 tabindex="-1" class="outline-none" {@attach focusOnMount}>Settings</h1>
    <button type="button" onclick={ondone}>Done</button>
  </header>
  <ClaudeSettings access={claude} onchange={onclaudechange} />
  <CardTypeSettings {cardTypesOff} onchange={oncardtypeschange} />
</main>
