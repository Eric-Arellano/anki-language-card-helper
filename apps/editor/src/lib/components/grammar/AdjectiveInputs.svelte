<script lang="ts">
import type { PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import type { GrammarFormKey } from '@anki-hebrew/card/grammar/forms.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { AdjectiveInputs } from '@anki-hebrew/card/parts-of-speech/adjective.ts';
import type { Snippet } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import TextInput from '../ui/TextInput.svelte';
import type { NoneOfThese } from '../ui/WiktionaryHas.svelte';
import RootInput from './RootInput.svelte';

let {
  adjective = $bindable(),
  root = $bindable(),
  held,
  heldRoot,
  choices,
  rootChoices,
  noneOf,
  children,
}: {
  adjective: AdjectiveInputs;
  root: string;
  held: Held<AdjectiveInputs>;
  heldRoot: string | undefined;
  choices: PrefillChoices['adjective'];
  rootChoices: PrefillChoices['root'];
  noneOf: (form: GrammarFormKey) => NoneOfThese;
  children: Snippet;
} = $props();
</script>

<fieldset>
  <legend class="sr-only">Adjective</legend>
  <div class="forms-row">
    {@render children()}
    <TextInput
      id={inputId('feminine')}
      label="Feminine singular, with niqqud"
      lang="he"
      required={false}
      choices={choices.feminine}
      none={noneOf('feminine')}
      held={held?.feminine}
      bind:value={adjective.feminine}
    />
    <TextInput
      id={inputId('masculinePlural')}
      label="Masculine plural, with niqqud"
      lang="he"
      required={false}
      choices={choices.masculinePlural}
      none={noneOf('masculinePlural')}
      held={held?.masculinePlural}
      bind:value={adjective.masculinePlural}
    />
    <TextInput
      id={inputId('femininePlural')}
      label="Feminine plural, with niqqud"
      lang="he"
      required={false}
      choices={choices.femininePlural}
      none={noneOf('femininePlural')}
      held={held?.femininePlural}
      bind:value={adjective.femininePlural}
    />
    <RootInput choices={rootChoices} held={heldRoot} none={noneOf('root')} bind:root />
  </div>
</fieldset>
