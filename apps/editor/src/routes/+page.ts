import { fetchCardTypesOff } from '#lib/api/anki/cards.ts';
import { fetchClaudeAccess } from '#lib/api/claude.ts';
import { fetchWordInProgress } from '#lib/api/draft.ts';
import type { PageLoad } from './$types';

// One static page that runs only in the browser, so Anki can serve it as a file.
export const prerender = true;
export const ssr = false;

export const load: PageLoad = async ({ fetch }) => ({
  claude: await fetchClaudeAccess(fetch),
  cardTypesOff: await fetchCardTypesOff(fetch),
  restoredWord: await fetchWordInProgress(),
});
