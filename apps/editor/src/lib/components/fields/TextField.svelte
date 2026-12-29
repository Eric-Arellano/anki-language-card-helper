<script lang="ts">
import { ENGLISH_FIELDS, type FieldKey, type FieldValues } from '@anki-hebrew/anki/note-type.ts';
import { type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import type { ComponentProps, Snippet } from 'svelte';
import { FIELD_LABELS } from '#lib/field-labels.ts';
import { inputId } from '#lib/input-ids.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import Field from './Field.svelte';

let {
  field,
  edits,
  held,
  onedit,
  below,
  ...frame
}: Omit<ComponentProps<typeof Field>, 'isGroup' | 'children'> & {
  edits: FieldValues;
  held: Held<FieldValues>;
  onedit: (field: FieldKey, value: string) => void;
  // What the field shows under its textarea.
  below?: Snippet;
} = $props();
</script>

<Field {field} {...frame}>
  {#snippet children({ describedBy })}
    <!-- The value is Anki HTML, except that a new line becomes `<br>` on save. -->
    <ChangedFrom
      label={FIELD_LABELS[field]}
      change={textChange(held && (held[field] ?? ''), edits[field] ?? '')}
      onrestore={() => onedit(field, held?.[field] ?? '')}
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
    {@render below?.()}
  {/snippet}
</Field>
