<script lang="ts">
// The infinitives Wiktionary gives the picked verb, offered under the word, since a verb's card
// goes by its infinitive. Picking a verb with several leaves the word blank rather than guessing,
// which empties what the learner typed, so until one is chosen the chips say why.
import type { DictionaryInfinitive } from '@anki-hebrew/dictionary/types.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import WiktionaryHas from '../ui/WiktionaryHas.svelte';

let {
  label,
  verb,
  infinitives,
  word = $bindable(),
  wordPointed = $bindable(),
}: {
  // The word input's own label, naming the choices for a screen reader.
  label: string;
  // The picked entry, pointed where Wiktionary points it.
  verb: string;
  infinitives: readonly DictionaryInfinitive[];
  word: string;
  wordPointed: string;
} = $props();

const unchosen = $derived(
  infinitives.length > 1 && word.trim() === '' && wordPointed.trim() === '',
);

// An infinitive is chosen as a pair. One Wiktionary gives only pointed leaves the unpointed
// spelling blank, which is never derived from the pointed.
function choose(pointed: string) {
  wordPointed = pointed;
  word = infinitives.find((infinitive) => infinitive.pointed === pointed)?.unpointed ?? '';
}
</script>

{#snippet instruction()}
  Wiktionary has {infinitives.length === 2 ? 'two' : infinitives.length} infinitives for
  <bdi lang="he" class="text-base">{verb}</bdi>. Choose one:
{/snippet}

<WiktionaryHas
  {label}
  lang="he"
  lead={unchosen ? instruction : undefined}
  options={infinitives.map(({ pointed }) => pointed)}
  isChosen={(pointed) => isSamePointedText(wordPointed, pointed)}
  onchoose={choose}
/>
