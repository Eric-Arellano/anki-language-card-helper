<script lang="ts">
import type { ComponentProps } from 'svelte';
import Row from '../ui/Row.svelte';
import TextField from './TextField.svelte';

let props: Pick<
  ComponentProps<typeof TextField>,
  'partOfSpeech' | 'value' | 'held' | 'onedit'
> = $props();
</script>

<Row name="Comments">
  <div class="@lg:pt-2.5">
    <TextField field="comments" {...props} namedByTitle />
  </div>
</Row>
