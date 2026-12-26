<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { untrack } from 'svelte';
import type { LoadedNote } from '#lib/api/anki.ts';
import { watchClaudeAccess } from '#lib/api/claude.ts';
import type { WordInProgress } from '#lib/api/draft.ts';
import CardEditor from '#lib/components/CardEditor.svelte';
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
$effect(() => watchClaudeAccess((access) => (claude = access)));

function start(next: LoadedNote | undefined) {
  note = next;
  restoredWord = undefined;
  card += 1;
}
</script>

<!-- Remounted for each card, so no input, attachment or message of the last one can carry over,
     including state added later. It also rechecks Anki's deck and note
     type, which may have been renamed since. A loaded note is a card too, so the editor reads it
     once, as its starting draft. -->
{#key card}
  <CardEditor
    {note}
    {restoredWord}
    {claude}
    onclaudeoff={(off) => (claude = off)}
    onclaudeon={() => (claude = { kind: 'ready' })}
    onnextcard={() => start(undefined)}
    onopennote={start}
  />
{/key}
