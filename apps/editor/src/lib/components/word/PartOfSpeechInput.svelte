<script lang="ts">
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import { PARTS_OF_SPEECH, type PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { PART_OF_SPEECH_HELP } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import ChoiceChips from '../grammar/ChoiceChips.svelte';
import QuotedText from '../ui/QuotedText.svelte';

const LABELS = {
  noun: 'Noun',
  verb: 'Verb',
  adjective: 'Adjective',
  adverb: 'Adverb',
  preposition: 'Preposition',
  phrase: 'Phrase',
  other: 'Other',
} satisfies Record<PartOfSpeech, string>;

const OPTIONS = PARTS_OF_SPEECH.map((value) => ({ value, label: LABELS[value] }));

let {
  partOfSpeech = $bindable(),
  held,
  offered,
  unoffered,
}: {
  partOfSpeech: PartOfSpeech | undefined;
  // '' when unchosen.
  held: Held<PartOfSpeech | ''>;
  // What the dictionary has where a note holds something else.
  offered: readonly PartOfSpeech[] | undefined;
  // What a loaded note holds that no chip offers.
  unoffered: string | undefined;
} = $props();
</script>

<div class="space-y-1">
  <ChoiceChips
    id={inputId('partOfSpeech')}
    legend="Part of speech"
    name="part-of-speech"
    options={OPTIONS}
    {offered}
    {unoffered}
    {held}
    bind:value={partOfSpeech}
  />
  <details class="hint">
    <summary class="cursor-pointer">Which part of speech?</summary>
    <ul class="mt-1 list-disc space-y-1 ps-5">
      {#each OPTIONS as { value, label } (value)}
        <li>{label}: <QuotedText text={PART_OF_SPEECH_HELP[value]} /></li>
      {/each}
    </ul>
  </details>
</div>
