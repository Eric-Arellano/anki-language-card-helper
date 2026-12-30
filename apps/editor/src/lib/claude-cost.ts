import type { PartOfSpeech } from '@anki-hebrew/anki/note-type.ts';

// What one call to Claude costs, beside each button that makes one. `pnpm eval`, at the app's effort
// on 2026-12-21, averaged $0.013 for examples, $0.015 for the check and $0.022 for a verb's meanings.
// The replies in `tests/fixtures/claude/`, at Claude Opus 5.5's prices, are $0.007 for examples,
// $0.017 for the check, $0.022 to $0.024 for a verb's meanings and $0.008 for a noun's.
// **Open:** the prompts have changed since. Measure again, with verbs apart from other words, and do
// so after changing the model, its effort or a prompt. The site's `he/claude.mdx` and `he/index.mdx`
// say these prices too.
// Dollars, since a learner anywhere reads them, and a tilde, since it is an estimate.
// *Rejected: `~1¢`, because the cent sign is less familiar outside the US; and a range on a button,
// because it is wider for little more meaning.*
export const CHECK_COST = '~$0.02';
export const EXAMPLES_COST = '~$0.01';

/** A verb costs more, since Claude also chooses each meaning's preposition. */
export function meaningsCost(partOfSpeech: PartOfSpeech | undefined): string {
  return partOfSpeech === 'verb' ? '~$0.02' : '~$0.01';
}
