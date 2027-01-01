<script lang="ts">
import { TRICKY_FORM_FIELDS } from '@anki-hebrew/anki/note-type.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { TrickyForms } from '@anki-hebrew/card/tricky-forms.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { TRICKY_FORMS_HELP } from '#lib/field-help.ts';
import Row from '../ui/Row.svelte';
import FieldGrid from './FieldGrid.svelte';
import type { OptionalFields } from './optional-fields.svelte.ts';
import TrickyForm from './TrickyForm.svelte';

let {
  optionalFields,
  partOfSpeech,
  trickyForms = $bindable(),
  held,
}: {
  optionalFields: OptionalFields;
  partOfSpeech: PartOfSpeech;
  trickyForms: TrickyForms;
  held: Held<TrickyForms>;
} = $props();
</script>

<Row name="Tricky forms">
  <fieldset aria-label="Tricky forms" class="min-w-0 @lg:pt-2.5">
    <p class="hint mb-3">{TRICKY_FORMS_HELP}</p>
    <FieldGrid>
      {#each TRICKY_FORM_FIELDS as fields, index (fields.prompt)}
        {@const trickyForm = trickyForms[index]}
        {#if trickyForm !== undefined && index < optionalFields.trickyFormsShown}
          <TrickyForm
            {fields}
            {partOfSpeech}
            bind:prompt={trickyForm.prompt}
            bind:answer={trickyForm.answer}
            bind:images={trickyForm.images}
            held={held?.[index]}
          />
        {/if}
      {/each}
    </FieldGrid>
    {#if optionalFields.trickyFormWaits}
      <button type="button" class="text-sm" onclick={optionalFields.showTrickyForm}>
        + Add a card for another tricky form
      </button>
    {/if}
  </fieldset>
</Row>
