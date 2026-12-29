<script lang="ts">
import type { ComponentProps } from 'svelte';
import Section from '../ui/Section.svelte';
import FieldGrid from './FieldGrid.svelte';
import TextField from './TextField.svelte';

let props: Pick<
  ComponentProps<typeof TextField>,
  'partOfSpeech' | 'edits' | 'held' | 'onedit'
> = $props();
</script>

<Section title="Comments">
  <FieldGrid>
    <TextField field="comments" {...props} namedByTitle />
  </FieldGrid>
</Section>
