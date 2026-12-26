import type { HandleClientError } from '@sveltejs/kit/hooks';
import { describeError } from '#lib/api/http.ts';

/** What `+error.svelte` says when the page can't load, rather than SvelteKit's "Internal Error". */
export const handleError: HandleClientError = ({ kind, error }) => {
  if (kind !== 'unknown') return error;
  console.error(error);
  return describeError(error);
};
