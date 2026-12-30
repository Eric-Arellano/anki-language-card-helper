<script lang="ts">
import type { Suggestions, SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { filledBlanks } from '@anki-hebrew/card/ai/suggest.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { askForSuggestions } from '#lib/ai/ask.ts';
import { createClaudeCall } from '#lib/ai/claude-call.svelte.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';

let {
  request,
  blocker,
  examples,
  onexamples,
  onclaudeoff,
  suggested = $bindable(),
}: {
  // What Claude is asked about, as the inputs hold it now.
  request: SuggestRequest;
  // Why there is nothing to ask for yet.
  blocker: string | undefined;
  examples: readonly Example[];
  onexamples: (examples: Example[]) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // What Claude last wrote, which the examples' badge compares with what they hold.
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
  const filled = filledBlanks(suggestions, examples);
  if (filled.examples === undefined) return 'Claude added no examples.';
  onexamples(filled.examples);
  suggested = filled;
  return undefined;
}
</script>

<ClaudeButton
  label="Suggest with Claude"
  title="Claude writes examples for you. What Claude writes is marked “Suggested” until you edit it."
  {blocker}
  status={call.status}
  failure="Claude couldn't suggest examples."
  onclick={() => call.run(suggest)}
/>
