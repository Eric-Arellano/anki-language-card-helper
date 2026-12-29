<script lang="ts">
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';

let { candidate }: { candidate: DictionaryCandidate } = $props();
</script>

<span class="text-2xl" lang="he" dir="rtl">{candidate.pointed ?? candidate.title}</span>
<span class="text-sm text-taupe-400">{candidate.wiktionaryPartOfSpeech}</span>
{#if candidate.roots.length > 0}
  <span class="text-sm text-taupe-400">
    root <bdi lang="he">{candidate.roots.join(', ')}</bdi>
  </span>
{/if}
