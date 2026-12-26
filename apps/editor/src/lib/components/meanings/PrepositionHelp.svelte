<script lang="ts">
import { type GovernedPreposition, POINTED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import QuotedText from '../ui/QuotedText.svelte';

let {
  suggested,
}: {
  // From the dictionary, which names them for few verbs, and for the entry, not for a meaning.
  suggested: readonly GovernedPreposition[];
} = $props();
</script>

<div class="hint space-y-1">
  <!-- “Not sure” is only here, since Claude's prompt quotes the rest and must always choose. -->
  <p>
    <QuotedText text={VERB_MEANING_PREPOSITION_HELP.lead} />
    <QuotedText text="If you don't know, leave “Not sure”." />
  </p>
  {#if suggested.length > 0}
    <p>
      Wiktionary lists
      <bdi lang="he"
        >{suggested.map((preposition) => POINTED_PREPOSITIONS[preposition]).join(', ')}</bdi
      >
      for this verb, but doesn't say for which meaning.
    </p>
  {/if}
  <details>
    <summary class="cursor-pointer">Which preposition?</summary>
    <ul class="mt-1 list-disc space-y-1 ps-5">
      {#each VERB_MEANING_PREPOSITION_HELP.cases as line (line)}
        <li><QuotedText text={line} /></li>
      {/each}
    </ul>
  </details>
</div>
