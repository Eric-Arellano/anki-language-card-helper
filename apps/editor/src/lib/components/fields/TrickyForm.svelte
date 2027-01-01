<script lang="ts">
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import {
  type FieldKey,
  type FieldValues,
  TRICKY_FORM_ANSWERS,
  type TrickyFormPrompt,
} from '@anki-hebrew/anki/note-type.ts';
import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { attachmentsChange, type Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { FIELD_LABELS } from '#lib/field-labels.ts';
import { buildLinkUrl, LINKS, promptImageSearches } from '#lib/links.ts';
import ImagesInput from '../media/ImagesInput.svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import TextField from './TextField.svelte';

let {
  prompt,
  partOfSpeech,
  edits,
  held,
  images = $bindable(),
  onedit,
}: {
  prompt: TrickyFormPrompt;
  partOfSpeech: PartOfSpeech;
  edits: FieldValues;
  held: Held<CardDraft>;
  // The prompt's.
  images: Attachment[];
  onedit: (field: FieldKey, value: string) => void;
} = $props();

const answer = $derived(TRICKY_FORM_ANSWERS[prompt]);
const imagesLabel = $derived(`Images for ${FIELD_LABELS[prompt]}`);
const heldImages = $derived(held?.media.promptImages[prompt]);
const searches = $derived(promptImageSearches(ankiFieldHtmlToText(edits[prompt] ?? '')));
</script>

<TextField field={prompt} {partOfSpeech} {edits} held={held?.edits} {onedit} imagesFor={prompt}>
  {#snippet below()}
    <ChangedFrom
      label={imagesLabel}
      change={attachmentsChange(heldImages, images, 'image')}
      quoted={false}
      onrestore={() => (images = [...(heldImages ?? [])])}
    >
      <ImagesInput label={imagesLabel} {prompt} bind:images>
        {#snippet links()}
          {#each searches.length === 0 ? [''] : searches as search, index (index)}
            <ExternalLink
              label={search || LINKS['images-en'].label}
              url={buildLinkUrl(LINKS['images-en'], search)}
              blankInput="prompt"
            />
          {/each}
        {/snippet}
      </ImagesInput>
    </ChangedFrom>
    {#if images.length > 0 && (edits[answer] ?? '').trim() === ''}
      <p class="hint text-amber-400">
        Anki won't make a card with these images until you write the Hebrew answer.
      </p>
    {/if}
  {/snippet}
</TextField>
<TextField field={answer} {partOfSpeech} {edits} held={held?.edits} {onedit} />
