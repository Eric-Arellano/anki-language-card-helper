<script lang="ts">
import type { ComponentProps } from 'svelte';
import Row from '../ui/Row.svelte';
import type { OptionalFields } from './optional-fields.svelte.ts';
import TextField from './TextField.svelte';

let {
  optionalFields,
  ...field
}: Pick<ComponentProps<typeof TextField>, 'partOfSpeech' | 'value' | 'held' | 'onedit'> & {
  optionalFields: OptionalFields;
} = $props();
</script>

<Row name="Comments">
  {#if optionalFields.commentsShown}
    <div class="@lg:pt-2.5">
      <TextField field="comments" {...field} namedByTitle />
    </div>
  {:else}
    <div class="text-sm @lg:pt-1">
      <!-- The label says what a comment does, since the field's help doesn't show yet. -->
      <button type="button" onclick={optionalFields.showComments}>
        + Add a comment to show with the answer
      </button>
    </div>
  {/if}
</Row>
