<script lang="ts">
import type { PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import type { GrammarFormKey } from '@anki-hebrew/card/grammar/forms.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import type { NounDraft } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import type { Snippet } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import Checkbox from '../ui/Checkbox.svelte';
import TextInput from '../ui/TextInput.svelte';
import type { NoneOfThese } from '../ui/WiktionaryHas.svelte';
import ChoiceChips from './ChoiceChips.svelte';
import RootInput from './RootInput.svelte';

const GENDERS: readonly { value: Gender; label: string }[] = [
  { value: 'm', label: 'Masculine' },
  { value: 'f', label: 'Feminine' },
  { value: 'mf', label: 'Both' },
];

let {
  noun = $bindable(),
  root = $bindable(),
  held,
  heldRoot,
  choices,
  rootChoices,
  noneOf,
  unoffered,
  children,
}: {
  noun: NounDraft;
  root: string;
  held: Held<NounDraft>;
  heldRoot: string | undefined;
  choices: PrefillChoices['noun'];
  rootChoices: PrefillChoices['root'];
  noneOf: (form: GrammarFormKey) => NoneOfThese;
  unoffered: UnofferedValues;
  children: Snippet;
} = $props();
</script>

<fieldset class="space-y-4">
  <legend class="sr-only">Noun</legend>
  <ChoiceChips
    id={inputId('gender')}
    legend="Gender"
    name="gender"
    options={GENDERS}
    offered={choices.gender}
    unoffered={unoffered.gender}
    held={held && (held.gender ?? '')}
    bind:value={noun.gender}
  />
  <!-- A noun like מים has no singular, so it agrees in the plural and has no forms to copy. -->
  <Checkbox label="Only plural, like מים" bind:checked={noun.pluralOnly} />
  <div class="forms-row">
    {@render children()}
    {#if noun.gender !== undefined && !noun.pluralOnly}
      <TextInput
        id={inputId('plural')}
        label={noun.gender === 'm' ? 'Masculine plural, with niqqud' : 'Plural, with niqqud'}
        lang="he"
        required={false}
        choices={choices.plural}
        none={noneOf('plural')}
        held={held?.plural}
        bind:value={noun.plural}
      />
    {/if}
    <!-- Only a masculine noun can have a feminine counterpart, so only it asks for one. -->
    {#if noun.gender === 'm' && !noun.pluralOnly}
      <TextInput
        id={inputId('feminine')}
        label="Feminine singular, with niqqud"
        lang="he"
        required={false}
        choices={choices.feminine}
        none={noneOf('feminine')}
        held={held?.feminine}
        bind:value={noun.feminine}
      />
      <TextInput
        id={inputId('femininePlural')}
        label="Feminine plural, with niqqud"
        lang="he"
        required={false}
        choices={choices.femininePlural}
        none={noneOf('femininePlural')}
        held={held?.femininePlural}
        bind:value={noun.femininePlural}
      />
    {/if}
    <RootInput choices={rootChoices} held={heldRoot} none={noneOf('root')} bind:root />
  </div>
</fieldset>
