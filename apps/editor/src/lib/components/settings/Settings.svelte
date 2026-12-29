<script lang="ts">
// A setting is a choice the learner makes once for every word, and that Anki either has no place for or
// makes hard, as it does study time. The rest, such as retention, stays in Anki's deck options.
// *Rejected: the deck's name, because the site tells learners to click “Hebrew”.*

import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { focusOnMount } from '#lib/focus-on-mount.ts';
import ClaudeSettings from './ClaudeSettings.svelte';
import StudyTimeSettings from './StudyTimeSettings.svelte';

let {
  claude,
  onclaudechange,
  ondone,
}: {
  claude: ClaudeAccess;
  onclaudechange: (access: ClaudeAccess) => void;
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
  <StudyTimeSettings />
</main>
