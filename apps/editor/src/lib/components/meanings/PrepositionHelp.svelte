<script lang="ts">
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import { type GovernedPreposition, POINTED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ExternalLink from '../ui/ExternalLink.svelte';
import QuotedText from '../ui/QuotedText.svelte';

let {
  word,
  claudeReady,
  suggested,
}: {
  word: string;
  claudeReady: boolean;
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
      <!-- Without Claude, the section's corner has this link. -->
      {#if claudeReady}
        <li>
          <ExternalLink
            label={LINKS.pealim.label}
            url={buildLinkUrl(LINKS.pealim, word)}
            blankInput={INPUT_NAMES.word}
          />
          names the preposition for some verbs.
        </li>
      {/if}
    </ul>
  </details>
</div>
