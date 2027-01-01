// Forvo files a recording under the spelling without niqqud, so a download for `שקט` may say
// `שֶׁקֶט`, “silence”, or `שָׁקֵט`, “quiet”. Wiktionary's one recording on that page serves all three
// of its entries alike.
import { isSameReading } from '@anki-hebrew/hebrew/spelling/pointed-text.ts';

export type RecordingCaution = {
  // The note's own reading, as its niqqud spells it, once it is one of the spelling's readings.
  listenFor: string | undefined;
  others: string[];
};

/** What to listen for in a recording, while the spelling has several `readings`. */
export function recordingCaution(
  readings: readonly string[],
  pointed: string,
): RecordingCaution | undefined {
  if (readings.length < 2) return undefined;
  const others = readings.filter((reading) => !isSameReading(reading, pointed));
  return { listenFor: others.length < readings.length ? pointed.trim() : undefined, others };
}
