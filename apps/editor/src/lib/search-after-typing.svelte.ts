import { untrack } from 'svelte';
import { afterTypingPauses } from './typing-pause.ts';

/**
 * What `ask` finds for the latest `query`, asked once typing pauses. Nothing while `query` returns
 * `undefined`. `query` must return plain JSON data, which says whether two queries are the same.
 */
export function searchAfterTyping<Query, Found>(
  query: () => Query | undefined,
  ask: (query: Query) => Promise<Found>,
) {
  // A string, so that an equal query in a new object doesn't search again.
  const key = $derived.by(() => {
    const latest = query();
    return latest === undefined ? undefined : JSON.stringify(latest);
  });
  const search = $derived.by(() => {
    if (key === undefined) return undefined;
    // Untracked, since `key` already says when to search again.
    const asked = untrack(query);
    if (asked === undefined) return undefined;
    return afterTypingPauses(
      key,
      () => key,
      () => ask(asked),
    );
  });

  return {
    /**
     * For `{#await}`, which shows only the latest promise, so an older search's answer never lands.
     * It resolves to `undefined` if typing went on.
     */
    get current(): Promise<Found | undefined> | undefined {
      return search;
    },
  };
}
