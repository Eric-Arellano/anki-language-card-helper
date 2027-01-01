<script lang="ts">
import { pluralHints } from '@anki-hebrew/card/checks/plural-hints.ts';
import type { MeaningLine } from '@anki-hebrew/card/meanings/line.ts';
import type { NounDraft } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import type { TrickyForm, TrickyForms } from '@anki-hebrew/card/tricky-forms.ts';
import type { IrregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import { includesPointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';

const REASONS = {
  'masculine-with-ot': 'the noun is masculine, but its plural ends in ־ות',
  'feminine-with-im': 'the noun is feminine, but its plural ends in ־ים',
  'changed-stem': 'the plural changes the word itself',
} satisfies Record<IrregularPlural, string>;

let {
  noun,
  wordPointed,
  meanings,
  trickyForms,
  onuse,
}: {
  noun: NounDraft;
  wordPointed: string;
  meanings: readonly MeaningLine[];
  trickyForms: TrickyForms;
  onuse: (trickyForm: TrickyForm, text: Pick<TrickyForm, 'prompt' | 'answer'>) => void;
} = $props();

const hints = $derived(pluralHints(noun, wordPointed, meanings));
const freeTrickyForm = $derived(trickyForms.find(({ answer }) => answer.trim() === ''));

// The number that the editor's labels give it.
function numberOf(trickyForm: TrickyForm): number {
  return trickyForms.indexOf(trickyForm) + 1;
}
</script>

{#each hints as hint (hint.plural)}
  {@const usedBy = trickyForms.find(({ answer }) => includesPointedText(answer, hint.plural))}
  <section aria-label="Irregular plural" class="space-y-2 rounded-lg bg-amber-950/40 px-4 py-3">
    <p>
      <bdi lang="he" class="text-xl">{hint.plural}</bdi>
      is irregular: {REASONS[hint.reason]}. You can add a card that quizzes you on this plural.
    </p>
    {#if usedBy !== undefined}
      <p class="hint">Tricky form {numberOf(usedBy)} already has this plural.</p>
    {:else if freeTrickyForm === undefined}
      <p class="hint">This word already has two tricky forms, the most a word can have.</p>
    {:else}
      <!-- A prompt the learner already wrote stays. -->
      <button
        type="button"
        class="text-sm"
        onclick={() =>
          onuse(freeTrickyForm, {
            prompt: freeTrickyForm.prompt.trim() === '' ? hint.prompt : freeTrickyForm.prompt,
            answer: hint.answer,
          })}
      >
        Use <bdi lang="he" class="text-lg">{hint.answer}</bdi> as Tricky form
        {numberOf(freeTrickyForm)}
      </button>
    {/if}
  </section>
{/each}
