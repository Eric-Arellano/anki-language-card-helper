<script lang="ts">
import type { FieldValues, PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { VARIANTS_HELP } from '#lib/field-help.ts';
import Row from '../ui/Row.svelte';
import FieldGrid from './FieldGrid.svelte';
import type { OptionalFields } from './optional-fields.svelte.ts';
import Variant from './Variant.svelte';

let {
  optionalFields,
  partOfSpeech,
  edits,
  held,
  promptImages = $bindable(),
}: {
  optionalFields: OptionalFields;
  partOfSpeech: PartOfSpeech;
  edits: FieldValues;
  held: Held<CardDraft>;
  promptImages: CardDraft['media']['promptImages'];
} = $props();
</script>

<Row name="Variants">
  <fieldset aria-label="Variants" class="min-w-0 @lg:pt-2.5">
    <p class="hint mb-3">{VARIANTS_HELP}</p>
    <FieldGrid>
      {#each optionalFields.variants as prompt (prompt)}
        <Variant
          {prompt}
          {partOfSpeech}
          {edits}
          {held}
          bind:images={promptImages[prompt]}
          onedit={optionalFields.setEdit}
        />
      {/each}
    </FieldGrid>
    {#if optionalFields.variantWaits}
      <button type="button" class="text-sm" onclick={optionalFields.showVariant}>
        + Another variant
      </button>
    {/if}
  </fieldset>
</Row>
