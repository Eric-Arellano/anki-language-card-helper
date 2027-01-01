<script lang="ts">
import type { ExamplesRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { hebrewWord, holdsVerbPast } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import CommentsRow from './fields/CommentsRow.svelte';
import ExamplesRow from './fields/ExamplesRow.svelte';
import type { OptionalFields } from './fields/optional-fields.svelte.ts';
import TrickyFormsRow from './fields/TrickyFormsRow.svelte';
import MediaRows from './media/MediaRows.svelte';
import Row from './ui/Row.svelte';
import Section from './ui/Section.svelte';

let {
  inputs,
  edits = $bindable(),
  trickyForms = $bindable(),
  media = $bindable(),
  examples = $bindable(),
  held,
  optionalFields,
  listeningOn,
  claudeReady,
  onclaudeoff,
}: {
  inputs: CardDraft['inputs'];
  edits: CardDraft['edits'];
  trickyForms: CardDraft['trickyForms'];
  media: CardDraft['media'];
  examples: CardDraft['examples'];
  held: Held<CardDraft>;
  optionalFields: OptionalFields;
  // Whether the learner has Listening cards on for new words.
  listeningOn: boolean;
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

// Here rather than in the examples' row, which goes away while an undone pick leaves the word
// without a part of speech.
let examplesAnswered: ExamplesRequest | undefined = $state.raw();

// Once a tricky form shows, its row offers the next.
const offersTrickyForm = $derived(
  optionalFields.trickyFormsShown === 0 && optionalFields.trickyFormWaits,
);
</script>

<Section title="Make your cards better">
  <div>
    <MediaRows
      bind:media
      held={held?.media}
      {listeningOn}
      meanings={inputs.meanings}
      word={{ unpointed: hebrewWord(inputs), pointed: inputs.wordPointed }}
      verbPast={holdsVerbPast(inputs)
        ? { unpointed: inputs.verb.pastUnpointed, pointed: inputs.verb.pastPointed }
        : undefined}
    />
    {#if inputs.partOfSpeech !== undefined}
      {@const partOfSpeech = inputs.partOfSpeech}
      <ExamplesRow
        {inputs}
        {partOfSpeech}
        {edits}
        bind:examples
        {held}
        {optionalFields}
        {claudeReady}
        bind:answered={examplesAnswered}
        {onclaudeoff}
      />
      {#if optionalFields.trickyFormsShown > 0}
        <TrickyFormsRow {optionalFields} {partOfSpeech} bind:trickyForms held={held?.trickyForms} />
      {/if}
      {#if optionalFields.commentsShown}
        <CommentsRow
          {partOfSpeech}
          value={edits.comments ?? ''}
          held={held && (held.edits.comments ?? '')}
          onedit={(value) => (edits.comments = value)}
        />
      {/if}
      <!-- Each label says what the field does, since its row and help don't show yet. -->
      {#if offersTrickyForm || !optionalFields.commentsShown}
        <Row name="More">
          <div class="flex flex-wrap gap-2 text-sm @lg:pt-1">
            {#if offersTrickyForm}
              <button type="button" onclick={optionalFields.showTrickyForm}>
                + Add a card for a tricky form
              </button>
            {/if}
            {#if !optionalFields.commentsShown}
              <button type="button" onclick={optionalFields.showComments}>
                + Add a comment to show with the answer
              </button>
            {/if}
          </div>
        </Row>
      {/if}
    {/if}
  </div>
</Section>
