<script lang="ts">
import { type FieldKey, type FieldValues, VARIANT_ANSWERS } from '@anki-hebrew/anki/note-type.ts';
import { pluralHints } from '@anki-hebrew/card/checks/plural-hints.ts';
import type { MeaningLine } from '@anki-hebrew/card/meanings/line.ts';
import type { NounDraft } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import { VARIANT_PROMPTS } from '@anki-hebrew/card/variants.ts';
import { includesPointedText } from '@anki-hebrew/hebrew/normalize.ts';
import type { IrregularPlural } from '@anki-hebrew/hebrew/plural.ts';

const REASONS = {
  'masculine-with-ot': 'the noun is masculine, but its plural ends in ־ות',
  'feminine-with-im': 'the noun is feminine, but its plural ends in ־ים',
  'changed-stem': 'the plural changes the word itself',
} satisfies Record<IrregularPlural, string>;

// Each variant's fields, and the number the editor's labels give it.
const VARIANT_FIELDS = VARIANT_PROMPTS.map((prompt, index) => ({
  prompt,
  field: VARIANT_ANSWERS[prompt],
  number: index + 1,
}));

let {
  noun,
  pointed,
  meanings,
  edits,
  shownFields,
  onuse,
}: {
  noun: NounDraft;
  pointed: string;
  meanings: readonly MeaningLine[];
  edits: FieldValues;
  // A hidden variant is never offered.
  shownFields: readonly FieldKey[];
  onuse: (field: FieldKey, value: string) => void;
} = $props();

const hints = $derived(pluralHints(noun, pointed, meanings));
const variants = $derived(
  VARIANT_FIELDS.filter(({ field }) => shownFields.includes(field)).map((variant) => ({
    ...variant,
    answer: edits[variant.field] ?? '',
  })),
);
const freeVariant = $derived(variants.find((variant) => variant.answer.trim() === ''));

// A prompt the human already wrote stays.
function use(answer: string, prompt: string) {
  // Read before writing the answer, which makes the next variant the free one.
  const variant = freeVariant;
  if (variant === undefined) return;
  if (prompt !== '' && (edits[variant.prompt] ?? '').trim() === '') onuse(variant.prompt, prompt);
  onuse(variant.field, answer);
}
</script>

{#each hints as hint (hint.plural)}
  {@const usedBy = variants.find((variant) => includesPointedText(variant.answer, hint.plural))}
  <section aria-label="Irregular plural" class="space-y-2 rounded-lg bg-amber-950/40 px-4 py-3">
    <p>
      <bdi lang="he" class="text-xl">{hint.plural}</bdi>
      is irregular: {REASONS[hint.reason]}. A variant card could quiz you on this plural.
    </p>
    {#if usedBy !== undefined}
      <p class="hint">Variant {usedBy.number} already has this plural.</p>
    {:else if freeVariant === undefined}
      <p class="hint">Both variants are in use.</p>
    {:else}
      <button type="button" class="text-sm" onclick={() => use(hint.answer, hint.prompt)}>
        Use <bdi lang="he" class="text-lg">{hint.answer}</bdi> as Variant {freeVariant.number}
      </button>
    {/if}
  </section>
{/each}
