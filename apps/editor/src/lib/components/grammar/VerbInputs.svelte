<script lang="ts">
import type { PrefillChoices } from '@anki-hebrew/card/entry/prefill.ts';
import type { GrammarFormKey } from '@anki-hebrew/card/grammar/forms.ts';
import { misspellsPast } from '@anki-hebrew/card/grammar/needs.ts';
import { type Held, textChange } from '@anki-hebrew/card/note/changed-from.ts';
import type { UnofferedValues } from '@anki-hebrew/card/note/from-note.ts';
import type { VerbDraft } from '@anki-hebrew/card/parts-of-speech/verb.ts';
import { BINYANIM, type Binyan, hasInfinitive } from '@anki-hebrew/hebrew/binyan.ts';
import type { Snippet } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import TextInput from '../ui/TextInput.svelte';
import WiktionaryHas, { type NoneOfThese } from '../ui/WiktionaryHas.svelte';
import RootInput from './RootInput.svelte';
import UnofferedValue from './UnofferedValue.svelte';

let {
  verb = $bindable(),
  root = $bindable(),
  held,
  heldRoot,
  choices,
  rootChoices,
  noneOf,
  unoffered,
  children,
}: {
  verb: VerbDraft;
  root: string;
  held: Held<VerbDraft>;
  heldRoot: string | undefined;
  choices: PrefillChoices['verb'];
  rootChoices: PrefillChoices['root'];
  noneOf: (form: GrammarFormKey) => NoneOfThese;
  unoffered: UnofferedValues;
  children: Snippet;
} = $props();

const binyanErrorId = $props.id();
const shownUnofferedBinyan = $derived(verb.binyan === undefined ? unoffered.binyan : undefined);

// The blank option is there only to start unchosen, so the editor never guesses the binyan.
function setBinyan(value: Binyan | '') {
  verb.binyan = value === '' ? undefined : value;
}
</script>

<fieldset>
  <legend class="sr-only">Verb</legend>
  <div class="forms-row">
    {@render children()}
    <!-- A verb without an infinitive goes by its past, so the word's own inputs hold it. -->
    {#if hasInfinitive(verb.binyan)}
      <TextInput
        id={inputId('pastPointed')}
        label="Past for “he”, with niqqud"
        lang="he"
        required={false}
        choices={choices.pastPointed}
        none={noneOf('pastPointed')}
        held={held?.pastPointed}
        bind:value={verb.pastPointed}
      />
      <div class="grid content-start gap-1">
        <TextInput
          id={inputId('pastUnpointed')}
          label="Past for “he”, without niqqud"
          lang="he"
          choices={choices.pastUnpointed}
          held={held?.pastUnpointed}
          bind:value={verb.pastUnpointed}
        />
        {#if misspellsPast({ partOfSpeech: 'verb', verb })}
          <p class="text-sm text-amber-400" aria-live="polite">
            The past without niqqud doesn't have the same letters as
            <bdi lang="he">{verb.pastPointed.trim()}</bdi>.
          </p>
        {/if}
      </div>
    {/if}
    <TextInput
      id={inputId('present')}
      label="Present for “he”, with niqqud"
      lang="he"
      required={false}
      choices={choices.present}
      none={noneOf('present')}
      held={held?.present}
      bind:value={verb.present}
    />
    <TextInput
      id={inputId('future')}
      label="Future for “he”, with niqqud"
      lang="he"
      required={false}
      choices={choices.future}
      none={noneOf('future')}
      held={held?.future}
      bind:value={verb.future}
    />
    <div class="grid content-start gap-1">
      <ChangedFrom
        label="Binyan"
        change={textChange(held && (held.binyan ?? ''), verb.binyan ?? '')}
        onrestore={() => (verb.binyan = held?.binyan)}
      >
        <label class="grid gap-1">
          <span class="field-label required-mark">Binyan</span>
          <select
            id={inputId('binyan')}
            class="text-2xl"
            required
            aria-describedby={shownUnofferedBinyan === undefined ? undefined : binyanErrorId}
            bind:value={() => verb.binyan ?? '', setBinyan}
          >
            <option value=""></option>
            {#each BINYANIM as binyan (binyan)}
              <option value={binyan}>{binyan}</option>
            {/each}
          </select>
        </label>
      </ChangedFrom>
      {#if choices.binyan !== undefined}
        <WiktionaryHas
          label="Binyan"
          lang="en"
          options={choices.binyan}
          isChosen={(binyan) => binyan === verb.binyan}
          onchoose={(binyan) => (verb.binyan = binyan)}
        />
      {/if}
      {#if shownUnofferedBinyan !== undefined}
        <UnofferedValue id={binyanErrorId} value={shownUnofferedBinyan} list="Binyan" />
      {/if}
    </div>
    <RootInput choices={rootChoices} held={heldRoot} none={noneOf('root')} bind:root />
  </div>
</fieldset>
