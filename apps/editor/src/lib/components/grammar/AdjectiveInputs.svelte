<script lang="ts">
import type { PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { AdjectiveInputs } from '@anki-hebrew/card/parts-of-speech/adjective.ts';
import type { Snippet } from 'svelte';
import TextInput from '../ui/TextInput.svelte';
import RootInput from './RootInput.svelte';

let {
  adjective = $bindable(),
  root = $bindable(),
  held,
  heldRoot,
  choices,
  rootChoices,
  children,
}: {
  adjective: AdjectiveInputs;
  root: string;
  held: Held<AdjectiveInputs>;
  heldRoot: string | undefined;
  choices: PrefillChoices['adjective'];
  rootChoices: PrefillChoices['root'];
  children: Snippet;
} = $props();
</script>

<fieldset>
  <legend class="sr-only">Adjective</legend>
  <div class="forms-row">
    {@render children()}
    <TextInput
      label="Feminine singular, with niqqud"
      lang="he"
      required={false}
      choices={choices.feminine}
      held={held?.feminine}
      bind:value={adjective.feminine}
    />
    <TextInput
      label="Masculine plural, with niqqud"
      lang="he"
      required={false}
      choices={choices.masculinePlural}
      held={held?.masculinePlural}
      bind:value={adjective.masculinePlural}
    />
    <TextInput
      label="Feminine plural, with niqqud"
      lang="he"
      required={false}
      choices={choices.femininePlural}
      held={held?.femininePlural}
      bind:value={adjective.femininePlural}
    />
    <RootInput choices={rootChoices} held={heldRoot} bind:root />
  </div>
</fieldset>
