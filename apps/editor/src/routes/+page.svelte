<script lang="ts">
import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { tick, untrack } from 'svelte';
import type { LoadedNote } from '#lib/api/anki/notes.ts';
import type { WordInProgress } from '#lib/api/draft.ts';
import CardEditor from '#lib/components/CardEditor.svelte';
import Settings from '#lib/components/settings/Settings.svelte';
import TopBar from '#lib/components/TopBar.svelte';
import { wouldLeavePage } from '#lib/media/drop-target.ts';
import type { PageProps } from './$types';

let { data }: PageProps = $props();

let card = $state(0);
// The note the current card edits, or `undefined` for a new one.
let note: LoadedNote | undefined = $state.raw(untrack(() => data.restoredWord?.note));
// The word the last window left unfinished, which only the first card goes on with.
let restoredWord: WordInProgress | undefined = $state.raw(untrack(() => data.restoredWord));
// Above the `{#key}`, so once a reply turns Claude off, it stays off for every later card until
// the learner turns it back on.
let claude: ClaudeAccess = $derived(data.claude);
let cardTypesOffForNewWords: readonly OptionalCardType[] = $derived(data.cardTypesOffForNewWords);

// While Settings is open, where in the word the learner left off.
let leftOff: { scrollTop: number; focused: Element | null } | undefined = $state.raw();
let startAtClaude = $state(false);
const settingsOpen = $derived(leftOff !== undefined);

function start(next: LoadedNote | undefined) {
  note = next;
  restoredWord = undefined;
  card += 1;
}

async function openSettings(at: 'top' | 'claude') {
  if (settingsOpen) return;
  startAtClaude = at === 'claude';
  const { documentElement, activeElement } = document;
  leftOff = { scrollTop: documentElement.scrollTop, focused: activeElement };
  await tick();
  documentElement.scrollTop = 0;
}

async function closeSettings() {
  if (leftOff === undefined) return;
  const { scrollTop, focused } = leftOff;
  leftOff = undefined;
  await tick();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  document.documentElement.scrollTop = scrollTop;
}

// The editor listens for these on the whole window, so while Settings hides it, they stop before they
// reach it. Otherwise Cmd+Enter in Settings could add the word.
function keepFromHiddenEditor(event: Event) {
  if (settingsOpen) event.stopImmediatePropagation();
}

// The editor would have taken a stray file or link, so here Settings refuses it.
function refuseDragInSettings(event: DragEvent) {
  keepFromHiddenEditor(event);
  if (!settingsOpen || !wouldLeavePage(event)) return;
  event.preventDefault();
  if (event.dataTransfer !== null) event.dataTransfer.dropEffect = 'none';
}
</script>

<svelte:window
  onkeydowncapture={keepFromHiddenEditor}
  onpastecapture={keepFromHiddenEditor}
  ondragovercapture={refuseDragInSettings}
  ondropcapture={refuseDragInSettings}
/>

<TopBar {settingsOpen} onsettings={() => openSettings('top')} />

{#if settingsOpen}
  <Settings
    {claude}
    {startAtClaude}
    onclaudechange={(access) => (claude = access)}
    {cardTypesOffForNewWords}
    oncardtypeschange={(changed) => (cardTypesOffForNewWords = changed)}
    ondone={closeSettings}
  />
{/if}

<!-- Hidden rather than unmounted, so Settings loses neither the word nor a check or save under way. -->
<div hidden={settingsOpen}>
  <!-- Remounted for each card, so no input, attachment or message of the last one can carry over,
       including state added later. It also rechecks Anki's deck and note
       type, which may have been renamed since. A loaded note is a card too, so the editor reads it
       once, as its starting draft. -->
  {#key card}
    <CardEditor
      openedNote={note}
      {restoredWord}
      {claude}
      {cardTypesOffForNewWords}
      onclaudeoff={(off) => (claude = off)}
      onclaudeon={() => (claude = { kind: 'ready' })}
      onsettings={() => openSettings('claude')}
      onnextcard={() => start(undefined)}
      onopennote={start}
    />
  {/key}
</div>
