<script lang="ts">
import {
  type FieldKey,
  type FieldValues,
  TRICKY_FORM_ANSWERS,
} from '@anki-hebrew/anki/note-type.ts';
import { pluralHints } from '@anki-hebrew/card/checks/plural-hints.ts';
import type { MeaningLine } from '@anki-hebrew/card/meanings/line.ts';
import type { NounDraft } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import { TRICKY_FORM_PROMPTS } from '@anki-hebrew/card/tricky-forms.ts';
import type { IrregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import { includesPointedText } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';

const REASONS = {
  'masculine-with-ot': 'the noun is masculine, but its plural ends in ־ות',
  'feminine-with-im': 'the noun is feminine, but its plural ends in ־ים',
  'changed-stem': 'the plural changes the word itself',
} satisfies Record<IrregularPlural, string>;

// Each tricky form's fields, and the number the editor's labels give it.
const TRICKY_FORM_FIELDS = TRICKY_FORM_PROMPTS.map((prompt, index) => ({
  prompt,
  field: TRICKY_FORM_ANSWERS[prompt],
  number: index + 1,
}));

let {
  noun,
  wordPointed,
  meanings,
  edits,
  shownFields,
  onuse,
}: {
  noun: NounDraft;
  wordPointed: string;
  meanings: readonly MeaningLine[];
  edits: FieldValues;
  // A hidden tricky form is never offered.
  shownFields: readonly FieldKey[];
  onuse: (field: FieldKey, value: string) => void;
} = $props();

const hints = $derived(pluralHints(noun, wordPointed, meanings));
const trickyForms = $derived(
  TRICKY_FORM_FIELDS.filter(({ field }) => shownFields.includes(field)).map((trickyForm) => ({
    ...trickyForm,
    answer: edits[trickyForm.field] ?? '',
  })),
);
const freeTrickyForm = $derived(trickyForms.find((trickyForm) => trickyForm.answer.trim() === ''));

// A prompt the learner already wrote stays.
function use(answer: string, prompt: string) {
  // Read before writing the answer, which makes the next tricky form the free one.
  const trickyForm = freeTrickyForm;
  if (trickyForm === undefined) return;
  if (prompt !== '' && (edits[trickyForm.prompt] ?? '').trim() === '')
    onuse(trickyForm.prompt, prompt);
  onuse(trickyForm.field, answer);
}
</script>

{#each hints as hint (hint.plural)}
  {@const usedBy = trickyForms.find((trickyForm) =>
    includesPointedText(trickyForm.answer, hint.plural),
  )}
  <section aria-label="Irregular plural" class="space-y-2 rounded-lg bg-amber-950/40 px-4 py-3">
    <p>
      <bdi lang="he" class="text-xl">{hint.plural}</bdi>
      is irregular: {REASONS[hint.reason]}. You can add a card that quizzes you on this plural.
    </p>
    {#if usedBy !== undefined}
      <p class="hint">Tricky form {usedBy.number} already has this plural.</p>
    {:else if freeTrickyForm === undefined}
      <p class="hint">This word already has two tricky forms, the most a word can have.</p>
    {:else}
      <button type="button" class="text-sm" onclick={() => use(hint.answer, hint.prompt)}>
        Use <bdi lang="he" class="text-lg">{hint.answer}</bdi> as Tricky form
        {freeTrickyForm.number}
      </button>
    {/if}
  </section>
{/each}
