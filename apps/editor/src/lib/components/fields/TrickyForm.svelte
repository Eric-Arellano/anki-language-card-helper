<script lang="ts">
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { TRICKY_FORM_FIELDS } from '@anki-hebrew/anki/note-type.ts';
import { attachmentsChange, type Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { TrickyForm } from '@anki-hebrew/card/tricky-forms.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { FIELD_LABELS } from '#lib/field-labels.ts';
import { promptImageSearches } from '#lib/links.ts';
import ImageSearchLinks from '../media/ImageSearchLinks.svelte';
import ImagesInput from '../media/ImagesInput.svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import FieldGrid from './FieldGrid.svelte';
import TextField from './TextField.svelte';
import type { Place } from './tricky-forms.svelte.ts';

let {
  place,
  partOfSpeech,
  isByHand,
  prompt = $bindable(),
  answer = $bindable(),
  images = $bindable(),
  held,
}: TrickyForm & {
  place: Place;
  partOfSpeech: PartOfSpeech;
  // Whether the learner has both sides to write, and so gets help with them.
  isByHand: boolean;
  held: Held<TrickyForm>;
} = $props();

const fields = $derived(TRICKY_FORM_FIELDS[place]);
// The section's title says it for everyone else.
const hiddenLabelStart = $derived(`Tricky form ${place + 1}: `);
const help = $derived(isByHand ? undefined : null);
const imagesLabel = $derived(`Images for ${FIELD_LABELS[fields.prompt]}`);
</script>

<!-- Takes focus on a click anywhere in it, so a click is enough to aim a paste at its images. -->
<div class="outline-none" data-image-field={fields.prompt} tabindex="-1">
  <FieldGrid>
    <TextField
      field={fields.prompt}
      {partOfSpeech}
      {help}
      {hiddenLabelStart}
      value={prompt}
      held={held?.prompt}
      onedit={(value) => (prompt = value)}
    >
      {#snippet below()}
        {#if answer.trim() !== '' && prompt.trim() === '' && images.length === 0}
          <p class="hint text-amber-400">
            Write the English for
            <bdi lang="he" class="text-base">{ankiFieldHtmlToText(answer)}</bdi>. Without the
            English, Anki won't make the card.
          </p>
        {/if}
      {/snippet}
    </TextField>
    <TextField
      field={fields.answer}
      {partOfSpeech}
      {help}
      {hiddenLabelStart}
      value={answer}
      held={held?.answer}
      onedit={(value) => (answer = value)}
    />
  </FieldGrid>
  <ChangedFrom
    label={imagesLabel}
    change={attachmentsChange(held?.images, images, 'image')}
    quoted={false}
    onrestore={() => (images = [...(held?.images ?? [])])}
  >
    <ImagesInput label={imagesLabel} prompt={fields.prompt} bind:images>
      {#snippet links()}
        <ImageSearchLinks
          searches={promptImageSearches(ankiFieldHtmlToText(prompt))}
          blankInput="prompt"
        />
      {/snippet}
    </ImagesInput>
  </ChangedFrom>
  {#if images.length > 0 && answer.trim() === ''}
    <p class="hint mt-2 text-amber-400">
      Anki won't make a card with these images until you write the Hebrew answer.
    </p>
  {/if}
</div>
