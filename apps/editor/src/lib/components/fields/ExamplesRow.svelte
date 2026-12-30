<script lang="ts">
import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import {
  examplesSuggestion,
  isUnreadSuggestion,
  suggestRequest,
} from '@anki-hebrew/card/ai/suggest.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { type Example, isBlankExample } from '@anki-hebrew/card/examples.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { type Snippet, tick } from 'svelte';
import { askForSuggestions } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import { fieldDisplay } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import Guidance from '../ui/Guidance.svelte';
import Row from '../ui/Row.svelte';
import Examples from './Examples.svelte';
import type { OptionalFields } from './optional-fields.svelte.ts';

let {
  inputs,
  partOfSpeech,
  edits,
  examples = $bindable(),
  held,
  optionalFields,
  claudeReady,
  suggested = $bindable(),
  onclaudeoff,
}: {
  inputs: CardDraft['inputs'];
  partOfSpeech: PartOfSpeech;
  edits: CardDraft['edits'];
  examples: Example[];
  held: Held<CardDraft>;
  optionalFields: OptionalFields;
  claudeReady: boolean;
  // What Claude last wrote.
  suggested: Suggestions;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

let box: HTMLFieldSetElement;

const { label, help } = $derived(fieldDisplay('examples', partOfSpeech));
const request = $derived(suggestRequest({ inputs, edits }, partOfSpeech));
const word = $derived(hebrewWord(inputs).trim());
const unread = $derived(isUnreadSuggestion(suggested.examples, examples));

// Here rather than beside the button, which moves as the row opens.
const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });
const suggestion = $derived(examplesSuggestion(request, examples, suggested.examples));
// While Claude answers, the button stays to say so, even once the learner types an example.
const showsButton = $derived(
  claudeReady && (suggestion !== undefined || call.status.kind === 'asking'),
);

async function suggest(): Promise<string | undefined> {
  const asked = JSON.stringify(request);
  const hadFocus = box.contains(document.activeElement);
  const suggestions = await askForSuggestions(request);
  if (JSON.stringify(request) !== asked) {
    return (
      'You made changes while Claude was answering, so Claude filled in nothing. ' +
      'Click “Write with Claude” to ask again.'
    );
  }
  // What the learner typed meanwhile wins.
  if (!examples.every(isBlankExample)) return undefined;
  if (suggestions.examples === undefined) return 'Claude added no examples.';
  optionalFields.fillExamples(suggestions.examples);
  suggested = suggestions;
  if (hadFocus) await keepFocus();
  return undefined;
}

// The button just clicked is grayed out, which would send a keyboard back to the top of the page. To
// the box rather than an example, so that Space still scrolls the page.
async function keepFocus() {
  await tick();
  const { activeElement } = document;
  if (activeElement === document.body || activeElement?.matches(':disabled')) {
    box.focus({ preventScroll: true });
  }
}
</script>

{#snippet claudeButton(beside?: Snippet)}
  <ClaudeButton
    label="Write with Claude"
    title="Claude writes examples for you. What Claude writes is marked “Suggested” until you edit it."
    blocker={suggestion?.kind === 'blocked' ? suggestion.reason : undefined}
    done={suggestion?.kind === 'done' ? 'Written by Claude' : undefined}
    status={call.status}
    failure="Claude couldn't write examples."
    onclick={() => call.run(suggest)}
    {beside}
  />
{/snippet}

{#snippet writeYourOwn()}
  <button type="button" onclick={optionalFields.showExamples}>
    {claudeReady ? '+ Write your own' : '+ Add an example sentence'}
  </button>
{/snippet}

<Row name={label}>
  <fieldset
    bind:this={box}
    id={inputId('examples')}
    tabindex="-1"
    aria-label={label}
    aria-describedby={optionalFields.examplesShown
      ? ['help-examples', unread && 'suggested-examples'].filter(Boolean).join(' ')
      : undefined}
    class="min-w-0 space-y-3 text-sm outline-none @lg:pt-1"
  >
    {#if optionalFields.examplesShown}
      <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div class="min-w-0 flex-1 basis-72 space-y-1.5 @lg:pt-1.5">
          {#if unread}
            <span
              id="suggested-examples"
              class="chip claude-tag"
              title="Claude wrote these examples. Read them over, and fix what's wrong."
            >
              Suggested
            </span>
          {/if}
          {#if help !== undefined}
            <Guidance guidance={help} id="help-examples" />
          {/if}
        </div>
        {#if showsButton}
          {@render claudeButton()}
        {/if}
      </div>
      <Examples
        bind:examples
        held={held?.examples}
        {word}
        withoutWord={examplesWithoutWord({ examples, inputs, formsField: edits.forms ?? '' })}
      />
    {:else if showsButton}
      {@render claudeButton(writeYourOwn)}
    {:else}
      {@render writeYourOwn()}
    {/if}
  </fieldset>
</Row>
