import { AiError } from '@anki-hebrew/claude/client.ts';
import { AddonError } from '#lib/api/http.ts';

/** What the editor says is wrong. Only what may be a bug has `details`, in a developer's words, which
 * the editor offers to copy beside a link to the site's help page. */
export type Problem = { message: string; details?: string };

/** `lead` says what couldn't be done, as a sentence that the problem follows. */
export type Failure = { kind: 'failed'; lead: string; problem: Problem };

/** An error raised in the page whose message the learner can act on. The add-on's class of the same
 * name reaches the page as an `AddonError`. */
export class LearnerFacingError extends Error {
  override name = 'LearnerFacingError';
}

// Restarting is safe, since the add-on keeps the word in progress.
export const APP_BUG_MESSAGE =
  'Try again. If you see this message again, restart Anki. The card helper keeps your word.';

/** What to say about `error`, which is the app's bug unless something worded it for the learner. */
export function describeError(error: unknown): Problem {
  if (isLearnerFacing(error)) return { message: error.message };
  return { message: APP_BUG_MESSAGE, details: String(error) };
}

export function describeFailure(lead: string, error: unknown): Failure {
  return { kind: 'failed', lead, problem: describeError(error) };
}

function isLearnerFacing(error: unknown): error is Error {
  return (
    error instanceof LearnerFacingError ||
    error instanceof AiError ||
    (error instanceof AddonError && 'message' in error.body)
  );
}
