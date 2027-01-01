import { getJson } from '#lib/api/http.ts';
import type { Problem } from '#lib/problem.ts';

export type AnkiSetup = {
  /** Whether the next add also makes the deck. */
  makesDeck: boolean;
  /** Whether the learner has ever added a word here. An imported deck's words don't count. */
  hasAddedWord: boolean;
  /** What stops a save to this Anki. The add-on refuses a word then, but only once the learner has
   * filled in the card. */
  problem?: Problem;
};

/** Whether Anki can take a word, as `setup_problem.py` in the add-on decides. */
export function fetchAnkiSetup(): Promise<AnkiSetup> {
  return getJson('/api/anki/setup');
}
