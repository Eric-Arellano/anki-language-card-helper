<script lang="ts">
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import type { TrickyFormFields } from '@anki-hebrew/anki/note-type.ts';
import { attachmentsChange, type Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { TrickyForm } from '@anki-hebrew/card/tricky-forms.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { FIELD_LABELS } from '#lib/field-labels.ts';
import { promptImageSearches } from '#lib/links.ts';
import ImageSearchLinks from '../media/ImageSearchLinks.svelte';
import ImagesInput from '../media/ImagesInput.svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import TextField from './TextField.svelte';

let {
  fields,
  partOfSpeech,
  prompt = $bindable(),
  answer = $bindable(),
  images = $bindable(),
  held,
}: TrickyForm & {
  // Names each box, for its label, its help and the save bar's links.
  fields: TrickyFormFields;
  partOfSpeech: PartOfSpeech;
  held: Held<TrickyForm>;
} = $props();

const imagesLabel = $derived(`Images for ${FIELD_LABELS[fields.prompt]}`);
</script>

<TextField
  field={fields.prompt}
  {partOfSpeech}
  value={prompt}
  held={held?.prompt}
  onedit={(value) => (prompt = value)}
  imagesFor={fields.prompt}
>
  {#snippet below()}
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
      <p class="hint text-amber-400">
        Anki won't make a card with these images until you write the Hebrew answer.
      </p>
    {/if}
  {/snippet}
</TextField>
<TextField
  field={fields.answer}
  {partOfSpeech}
  value={answer}
  held={held?.answer}
  onedit={(value) => (answer = value)}
/>
