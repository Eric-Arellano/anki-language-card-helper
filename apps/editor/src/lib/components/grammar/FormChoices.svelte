<script lang="ts">
// What the summary asks: which of the forms that Wiktionary lists to put on the card. The word can't be
// added until the learner chooses one, or none.
import type { GrammarForm } from '@anki-hebrew/card/grammar/forms.ts';
import type { CardInputsDraft } from '@anki-hebrew/card/inputs.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { inputId } from '#lib/input-ids.ts';
import WiktionaryHas from '../ui/WiktionaryHas.svelte';

let {
  form,
  word,
  isDeclined,
  onchoose,
  ondecline,
}: {
  form: GrammarForm;
  // The picked entry, pointed where Wiktionary points it.
  word: string;
  isDeclined: boolean;
  onchoose: (inputs: CardInputsDraft) => void;
  ondecline: () => void;
} = $props();

const count = $derived(form.offered.length === 2 ? 'two' : form.offered.length);
const isBlank = $derived(form.value.trim() === '');
const isUnanswered = $derived(isBlank && !isDeclined);

function decline() {
  onchoose(form.filledWith(''));
  ondecline();
}
</script>

{#snippet question()}
  Wiktionary has {count} {form.name.several} for
  <bdi lang="he" class="text-base">{word}</bdi>.
  {#if isUnanswered}
    <span class="required-mark font-medium whitespace-nowrap text-amber-400">Choose one</span>
  {/if}
{/snippet}

<!-- The box stays once answered, so the learner can change the answer where they gave it. -->
<div
  id={inputId(form.key)}
  class={[
    'rounded-lg border p-3',
    isUnanswered ? 'border-amber-400/60 bg-amber-950/30' : 'border-taupe-700',
  ]}
>
  <WiktionaryHas
    label={form.name.one}
    lang="he"
    lead={question}
    options={form.offered}
    isChosen={(option) => isSamePointedText(form.value, option)}
    onchoose={(option) => onchoose(form.filledWith(option))}
    none={{ isChosen: isBlank && isDeclined, onchoose: decline }}
  />
</div>
