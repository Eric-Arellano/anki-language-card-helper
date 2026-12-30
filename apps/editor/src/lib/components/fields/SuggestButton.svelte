<script lang="ts">
import type { FieldKey, FieldValues } from '@anki-hebrew/anki/note-type.ts';
import {
  SUGGESTED_HINTS,
  type Suggestions,
  type SuggestRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import { filledBlanks } from '@anki-hebrew/card/ai/suggest.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { askForSuggestions } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';

let {
  request,
  blocker,
  edits,
  examples,
  onedit,
  onexamples,
  onclaudeoff,
  suggested = $bindable(),
}: {
  // What Claude is asked about, as the inputs hold it now.
  request: SuggestRequest;
  // Why there is nothing to ask for yet.
  blocker: string | undefined;
  // With a hint blank where Claude may replace what it holds.
  edits: FieldValues;
  examples: readonly Example[];
  onedit: (field: FieldKey, value: string) => void;
  onexamples: (examples: Example[]) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // What Claude last wrote into each field, which the field's badge compares with what it holds.
  suggested: Suggestions;
} = $props();

const call = createClaudeCall({ onclaudeoff: (access) => onclaudeoff?.(access) });

async function suggest(): Promise<string | undefined> {
  const asked = JSON.stringify(request);
  const suggestions = await askForSuggestions(request);
  if (JSON.stringify(request) !== asked) {
    return (
      'You made changes while Claude was answering, so Claude filled in nothing. ' +
      'Click “Suggest with Claude” to ask again.'
    );
  }
  const filled = filledBlanks(suggestions, edits, examples);
  for (const field of SUGGESTED_HINTS) {
    const value = filled[field];
    if (value !== undefined) onedit(field, value);
  }
  if (filled.examples !== undefined) onexamples(filled.examples);
  suggested = { ...suggested, ...filled };
  return Object.keys(filled).length === 0
    ? 'Claude had nothing to add to the blank fields.'
    : undefined;
}
</script>

<ClaudeButton
  label="Suggest with Claude"
  title="Claude fills the blank hints and examples, and may replace the card helper's draft. Each one is marked “Suggested” until you edit it."
  {blocker}
  status={call.status}
  failure="Claude couldn't suggest hints and examples."
  onclick={() => call.run(suggest)}
/>
