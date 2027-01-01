import { getJson, postJsonForReply } from '#lib/api/http.ts';

/** The most cards Anki shows in a day: new ones, and ones the learner has studied before. */
export type DailyLimits = { newCards: number; reviews: number };

/** How long the learner may choose to study each day, and which choice Anki follows. */
export type StudyTime = {
  choices: readonly ({ minutes: number } & DailyLimits)[];
  inUse:
    | { kind: 'choice'; minutes: number }
    // Limits in Anki that match no choice.
    | ({ kind: 'ownNumbers' } & DailyLimits);
};

/** Reads the study time from Anki, or answers `null` before there is a deck to study. */
export function fetchStudyTime(): Promise<StudyTime | null> {
  return getJson('/api/anki/study-time');
}

/** Has Anki follow one of the choices. */
export function chooseStudyTime(minutes: number): Promise<void> {
  return postJsonForReply('/api/anki/study-time', { minutes });
}
