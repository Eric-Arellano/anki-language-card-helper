<script lang="ts">
import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { examplesSuggestion, isStillAsked, suggestRequest } from '@anki-hebrew/card/ai/suggest.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/input-names.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';
import { type Snippet, tick } from 'svelte';
import { askForSuggestions } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import { EXAMPLES_COST } from '#lib/claude-cost.ts';
import { fieldDisplay } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import ExternalLink from '../ui/ExternalLink.svelte';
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
  answered = $bindable(),
  onclaudeoff,
}: {
  inputs: CardDraft['inputs'];
  partOfSpeech: PartOfSpeech;
  edits: CardDraft['edits'];
  examples: Example[];
  held: Held<CardDraft>;
  optionalFields: OptionalFields;
  claudeReady: boolean;
  // The word as it was once Claude's last examples were added.
  answered: SuggestRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

let box: HTMLFieldSetElement;

const { label, help } = $derived(fieldDisplay('examples', partOfSpeech));
const request = $derived(suggestRequest({ inputs, edits, examples }, partOfSpeech));
const helpShown = $derived(help !== undefined && optionalFields.examplesHelpShown);
const word = $derived(hebrewWord(inputs).trim());

// Here rather than beside the button, which moves as the row opens.
const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });
const suggestion = $derived(examplesSuggestion(request, answered));
const hasExamples = $derived(request.examples.length > 0);
const claudeLabel = $derived(hasExamples ? 'Add more with Claude' : 'Write with Claude');

async function suggest(): Promise<string | undefined> {
  const asked = request;
  const hadFocus = box.contains(document.activeElement);
  const suggestions = await askForSuggestions(asked);
  if (!isStillAsked(asked, request)) {
    return (
      'You made changes while Claude was answering, so Claude filled in nothing. ' +
      `Click “${claudeLabel}” to ask again.`
    );
  }
  if (suggestions.examples === undefined) return 'Claude added no examples.';
  optionalFields.addExamples(suggestions.examples);
  answered = request;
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
    label={claudeLabel}
    title={hasExamples
      ? 'Claude adds examples for you to read over and fix. The ones you have stay as they are.'
      : 'Claude writes examples for you to read over and fix.'}
    cost={EXAMPLES_COST}
    blocker={suggestion.kind === 'blocked' ? suggestion.reason : undefined}
    done={suggestion.kind === 'done' ? 'Added by Claude' : undefined}
    status={call.status}
    failure="Claude couldn't write examples."
    onclick={() => call.run(suggest)}
    align="start"
    {beside}
  />
{/snippet}

{#snippet tatoebaLink(label: string)}
  <ExternalLink {label} url={buildLinkUrl(LINKS.tatoeba, word)} blankInput={INPUT_NAMES.word} />
{/snippet}

{#snippet tatoebaInFold()}
  You can find sentences with translations on {@render tatoebaLink(LINKS.tatoeba.label)}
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
    aria-describedby={helpShown ? 'help-examples' : undefined}
    class="min-w-0 space-y-3 text-sm outline-none @lg:pt-1"
  >
    {#if optionalFields.examplesShown}
      {#if help !== undefined && helpShown}
        <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div class="min-w-0 flex-1 basis-72 @lg:pt-1.5">
            <Guidance
              guidance={help}
              id="help-examples"
              more={claudeReady ? tatoebaInFold : undefined}
            />
          </div>
          {#if !claudeReady}
            <div class="@lg:pt-1.5">
              {@render tatoebaLink(`Sentences on ${LINKS.tatoeba.label}`)}
            </div>
          {/if}
        </div>
      {/if}
      <Examples
        bind:examples
        held={held?.examples}
        {word}
        withoutWord={examplesWithoutWord({ examples, inputs, formsField: edits.forms ?? '' })}
        addWithClaude={claudeReady ? claudeButton : undefined}
      />
    {:else if claudeReady}
      {@render claudeButton(writeYourOwn)}
    {:else}
      {@render writeYourOwn()}
    {/if}
  </fieldset>
</Row>
