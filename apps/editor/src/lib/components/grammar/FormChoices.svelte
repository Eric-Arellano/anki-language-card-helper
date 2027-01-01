<script lang="ts">
// What the summary asks: which of the forms that Wiktionary lists to put on the card. The word can be
// added without choosing.
import type { GrammarForm } from '@anki-hebrew/card/grammar/forms.ts';
import type { CardInputsDraft } from '@anki-hebrew/card/inputs.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import WiktionaryHas from '../ui/WiktionaryHas.svelte';

let {
  form,
  word,
  onchoose,
}: {
  form: GrammarForm;
  // The picked entry, pointed where Wiktionary points it.
  word: string;
  onchoose: (inputs: CardInputsDraft) => void;
} = $props();

const count = $derived(form.offered.length === 2 ? 'two' : form.offered.length);
</script>

{#snippet question()}
  Wiktionary has {count} {form.name.several} for
  <bdi lang="he" class="text-base">{word}</bdi>.
  {#if form.value.trim() === ''}
    Choose one:
  {/if}
{/snippet}

<WiktionaryHas
  label={form.name.one}
  lang="he"
  lead={question}
  options={form.offered}
  isChosen={(option) => isSamePointedText(form.value, option)}
  onchoose={(option) => onchoose(form.filledWith(option))}
/>
