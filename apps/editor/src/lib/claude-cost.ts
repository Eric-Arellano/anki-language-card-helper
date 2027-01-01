import type { PartOfSpeech } from '@anki-hebrew/hebrew/part-of-speech.ts';

// What one call to Claude costs, beside each button that makes one. In a trial of 20 words on
// 2026-12-31, with Claude Opus 5.6 at medium effort, a verb averaged $0.023 for its meanings, $0.010
// for examples and $0.015 for a check that found nothing. Another word averaged $0.014, $0.008 and
// $0.012. A check that finds something costs more, about $0.017. Image searches have since added about
// $0.005 to a verb's meanings and $0.002 to another word's, by `pnpm eval meanings`. Measure again after changing the
// model, its effort or a prompt. The site's `he/claude.mdx` and `he/index.mdx` say these prices too.
// Dollars, since a learner anywhere reads them, and a tilde, since it is an estimate.
// *Rejected: `~1¢`, because the cent sign is less familiar outside the US; and a range on a button,
// because it is wider for little more meaning.*
export const CHECK_COST = '~$0.02';
export const EXAMPLES_COST = '~$0.01';

/** A verb costs more, since Claude also chooses each meaning's preposition. */
export function meaningsCost(partOfSpeech: PartOfSpeech | undefined): string {
  return partOfSpeech === 'verb' ? '~$0.03' : '~$0.02';
}
