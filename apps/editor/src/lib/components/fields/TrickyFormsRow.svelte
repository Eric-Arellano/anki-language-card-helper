<script lang="ts">
import type { FieldValues } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { TRICKY_FORMS_HELP } from '#lib/field-help.ts';
import Row from '../ui/Row.svelte';
import FieldGrid from './FieldGrid.svelte';
import type { OptionalFields } from './optional-fields.svelte.ts';
import TrickyForm from './TrickyForm.svelte';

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

<Row name="Tricky forms">
  <fieldset aria-label="Tricky forms" class="min-w-0 @lg:pt-2.5">
    <p class="hint mb-3">{TRICKY_FORMS_HELP}</p>
    <FieldGrid>
      {#each optionalFields.trickyForms as prompt (prompt)}
        <TrickyForm
          {prompt}
          {partOfSpeech}
          {edits}
          {held}
          bind:images={promptImages[prompt]}
          onedit={optionalFields.setEdit}
        />
      {/each}
    </FieldGrid>
    {#if optionalFields.trickyFormWaits}
      <button type="button" class="text-sm" onclick={optionalFields.showTrickyForm}>
        + Add a card for another tricky form
      </button>
    {/if}
  </fieldset>
</Row>
