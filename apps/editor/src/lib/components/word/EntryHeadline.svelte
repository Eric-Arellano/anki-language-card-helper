<script lang="ts">
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';

let { entry }: { entry: DictionaryEntry } = $props();
</script>

<span class="text-2xl" lang="he" dir="rtl">{entry.pointed ?? entry.title}</span>
<span class="text-sm text-taupe-400">{entry.wiktionaryPartOfSpeech}</span>
{#if entry.roots.length > 0}
  <span class="text-sm text-taupe-400"> root <bdi lang="he">{entry.roots.join(', ')}</bdi> </span>
{/if}
