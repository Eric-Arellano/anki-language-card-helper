import type { ClaudeMessages } from '@anki-hebrew/claude/client.ts';
import { NotSavedError } from './answers.ts';

/** What one answer got wrong, none when it is right, and the answer itself as lines to read. */
export type Graded = { problems: string[]; lines: string[] };

export type EvalCase = { name: string; grade: (claude: ClaudeMessages) => Promise<Graded> };

/** The case's grade, where a call that failed is a problem, or `undefined` if it needs an unsaved answer. */
export async function gradeCase(
  { name, grade }: EvalCase,
  claude: ClaudeMessages,
): Promise<Graded | undefined> {
  try {
    return await grade(claude);
  } catch (error) {
    if (error instanceof NotSavedError) return undefined;
    return { problems: [`FAILED ${name}: ${error}`], lines: [] };
  }
}
