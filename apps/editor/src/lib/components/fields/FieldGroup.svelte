<script lang="ts">
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import {
  ENGLISH_FIELDS,
  type FieldKey,
  type FieldValues,
  isVariantPrompt,
  type PartOfSpeech,
  VARIANT_ANSWERS,
  type VariantPrompt,
} from '@anki-hebrew/anki/note-type.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { isUnreadSuggestion } from '@anki-hebrew/card/ai/suggest.ts';
import type { Attachment } from '@anki-hebrew/card/attachments.ts';
import { attachmentsChange, type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import { readingHintHasEnglish } from '@anki-hebrew/card/checks/hints.ts';
import type { Homograph } from '@anki-hebrew/card/checks/homographs.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import type { SameMeaningNote } from '#lib/anki/same-meaning-notes.ts';
import { fieldDisplay } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import { buildLinkUrl, LINKS, promptImageSearches } from '#lib/links.ts';
import ImagesInput from '../media/ImagesInput.svelte';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
import Guidance from '../ui/Guidance.svelte';
import ExamplesInput from './ExamplesInput.svelte';
import OtherReadings from './OtherReadings.svelte';
import SameMeaningNotes from './SameMeaningNotes.svelte';

let {
  fields,
  title,
  partOfSpeech,
  edits,
  held,
  examples = $bindable(),
  word,
  examplesWithoutWord,
  sameMeaningSearch,
  homographSearch,
  suggested,
  onedit,
  promptImages = $bindable(),
}: {
  // One group's.
  fields: readonly FieldKey[];
  // The section's, which names a field alone in its section, such as Comments, so that field's label
  // is for screen readers only, and the field spans the section.
  title: string;
  partOfSpeech: PartOfSpeech;
  edits: FieldValues;
  held: Held<CardDraft>;
  examples: Example[];
  // The word without niqqud, which the examples should use.
  word: string;
  examplesWithoutWord: number[];
  // The deck's other words for this English, which the Writing hint tells apart.
  sameMeaningSearch: Promise<SameMeaningNote[] | undefined> | undefined;
  // What else the word could be without niqqud, which the Reading hint tells apart.
  homographSearch: Promise<Homograph[] | undefined> | undefined;
  // What Claude last wrote into each field it suggested.
  suggested: Suggestions;
  onedit: (field: FieldKey, value: string) => void;
  promptImages: Record<VariantPrompt, Attachment[]>;
} = $props();

function lacksAnswer(prompt: VariantPrompt) {
  return (edits[VARIANT_ANSWERS[prompt]] ?? '').trim() === '';
}
</script>

<!-- Two columns pair a variant's prompt with its answer. Each field spans three rows of this grid,
     for its label, help and textarea, with a prompt's images under the textarea, so help of
     different lengths still lines up a pair's textareas. -->
<div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
  {#each fields as field (field)}
    {@const { label, help } = fieldDisplay(field, partOfSpeech)}
    {@const prompt = isVariantPrompt(field) ? field : undefined}
    {@const namedByTitle = fields.length === 1 && label === title}
    {@const unread = isUnreadSuggestion(field, suggested, edits, examples)}
    {@const hintHasEnglish =
      field === 'readingHint' && readingHintHasEnglish(edits.readingHint ?? '')}
    {@const describedBy =
      [
        help !== undefined && `help-${field}`,
        unread && `suggested-${field}`,
        hintHasEnglish && 'reading-hint-has-english',
      ]
        .filter(Boolean)
        .join(' ') || undefined}
    <!-- A paste or drop in a variant prompt's block goes to that prompt's images. A block takes
         focus on a click anywhere in it, so a click is enough to aim a paste: at this prompt,
         or for any other field, at Images. -->
    <div
      class={[
        'mb-3 grid gap-1 outline-none sm:row-span-3 sm:grid-rows-subgrid',
        (field === 'examples' || namedByTitle) && 'sm:col-span-2',
      ]}
      data-image-field={prompt}
      tabindex="-1"
    >
      <div class="flex items-end justify-between gap-2">
        <span class="flex items-center gap-2">
          {#if field === 'examples'}
            <span id="label-{field}" class="field-label">{label}</span>
          {:else}
            <label for={inputId(field)} class={namedByTitle ? 'sr-only' : 'field-label'}>
              {label}
            </label>
          {/if}
          {#if unread}
            <span
              id="suggested-{field}"
              class="chip claude-tag"
              title="Claude wrote this field. Read it over, and fix what's wrong."
            >
              Suggested
            </span>
          {/if}
        </span>
      </div>
      {#if help !== undefined}
        <Guidance guidance={help} id="help-{field}" />
      {/if}
      <div class="space-y-2 sm:row-start-3">
        {#if field === 'examples'}
          <ExamplesInput
            bind:examples
            held={held?.examples}
            labelledBy="label-{field}"
            {describedBy}
            {word}
            withoutWord={examplesWithoutWord}
          />
        {:else}
          <!-- The value is Anki HTML, except that a new line becomes `<br>` on save. -->
          <ChangedFrom
            {label}
            change={textChange(held && (held.edits[field] ?? ''), edits[field] ?? '')}
            onrestore={() => onedit(field, held?.edits[field] ?? '')}
          >
            <!-- One line tall while empty, growing as the human types, where the browser sizes a
                 field to its content. Elsewhere it keeps two rows and a resize handle. -->
            <textarea
              id={inputId(field)}
              dir={ENGLISH_FIELDS.has(field) ? 'ltr' : 'auto'}
              rows="2"
              class="w-full field-sizing-content font-hebrew text-xl supports-[field-sizing:content]:resize-none"
              aria-describedby={describedBy}
              value={edits[field] ?? ''}
              oninput={(event) => onedit(field, event.currentTarget.value)}
            ></textarea>
          </ChangedFrom>
        {/if}
        {#if prompt !== undefined}
          {@const searches = promptImageSearches(ankiFieldHtmlToText(edits[field] ?? ''))}
          <ChangedFrom
            label="Images for {label}"
            change={attachmentsChange(
              held?.media.promptImages[prompt],
              promptImages[prompt],
              'image',
            )}
            quoted={false}
            onrestore={() => (promptImages[prompt] = [...(held?.media.promptImages[prompt] ?? [])])}
          >
            <ImagesInput label="Images for {label}" {prompt} bind:images={promptImages[prompt]}>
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
          {#if promptImages[prompt].length > 0 && lacksAnswer(prompt)}
            <p class="hint text-amber-400">
              No card shows these images until this variant has a Hebrew answer.
            </p>
          {/if}
        {/if}
        {#if field === 'writingHint'}
          <SameMeaningNotes
            search={sameMeaningSearch}
            hintBlank={(edits.writingHint ?? '').trim() === ''}
          />
        {:else if field === 'readingHint'}
          {#if hintHasEnglish}
            <p id="reading-hint-has-english" class="hint text-amber-400" aria-live="polite">
              Write the “Reading hint” in Hebrew only. English could give away the answer.
            </p>
          {/if}
          <OtherReadings
            {word}
            search={homographSearch}
            hintBlank={(edits.readingHint ?? '').trim() === ''}
          />
        {/if}
      </div>
    </div>
  {/each}
</div>
