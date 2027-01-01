<script lang="ts">
// A setting is a choice the learner makes once for every word, and that Anki either has no place for or
// makes hard, as it does study time. The rest, such as retention, stays in Anki's deck options.
// The check of Anki's setup is the exception: it offers no choice, only a fix for what is wrong.
// *Rejected: the deck's name, because the site tells learners to click “Hebrew”.*
//
// In order: what is wrong, how the learner studies, and then Claude, which most learners set up once.
// *Rejected: tabs, or a one-line row that opens each setting, because the page is short enough to show
// every choice.*

import type { SettingsCardType } from '@anki-hebrew/anki/card-types.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { tick } from 'svelte';
import { focusOnMount } from '#lib/focus-on-mount.ts';
import AnkiCheckUp from './AnkiCheckUp.svelte';
import CardTypeSettings from './CardTypeSettings.svelte';
import ClaudeSettings from './ClaudeSettings.svelte';
import StudyTimeSettings from './StudyTimeSettings.svelte';

let {
  claude,
  startAtClaude,
  onclaudechange,
  cardTypesOffForNewWords,
  oncardtypeschange,
  ondone,
}: {
  claude: ClaudeAccess;
  // Whether the learner came to fix Claude's key, rather than to look through every setting.
  startAtClaude: boolean;
  onclaudechange: (access: ClaudeAccess) => void;
  cardTypesOffForNewWords: readonly SettingsCardType[];
  oncardtypeschange: (cardTypesOffForNewWords: readonly SettingsCardType[]) => void;
  ondone: () => void;
} = $props();

let claudeSection: HTMLElement | undefined = $state();

// Each section above Claude grows once Anki answers, and would push Claude back out of view.
let sectionsToRead = 3;
async function onread() {
  sectionsToRead -= 1;
  if (!startAtClaude || sectionsToRead > 0) return;
  await tick();
  claudeSection?.scrollIntoView();
  claudeSection?.querySelector('input')?.focus({ preventScroll: true });
}
</script>

<main class="mx-auto max-w-240 space-y-6 px-4 pt-4 pb-6">
  <header class="flex items-center justify-between gap-4">
    <!-- Focused, so a screen reader says where the learner now is. -->
    <h1 tabindex="-1" class="outline-none" {@attach focusOnMount}>Settings</h1>
    <button type="button" onclick={ondone}>Done</button>
  </header>
  <AnkiCheckUp {onread} />
  <!-- Above the study time, which counts cards, so the learner first sees what a card is. -->
  <CardTypeSettings {cardTypesOffForNewWords} onchange={oncardtypeschange} {onread} />
  <StudyTimeSettings {onread} />
  <div bind:this={claudeSection}>
    <ClaudeSettings access={claude} onchange={onclaudechange} />
  </div>
</main>
