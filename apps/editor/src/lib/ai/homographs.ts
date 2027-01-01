import type { Homograph } from '@anki-hebrew/card/reading-hint/homographs.ts';

/** `homographs` as a prompt lists them, under what the note's spelling could also be. */
export function homographLines(homographs: readonly Homograph[]): string {
  return [
    'Without niqqud, its spelling could also be:',
    ...homographs.map(
      ({ pointed, partOfSpeech, definitions }) =>
        `- ${pointed} (${partOfSpeech}): ${definitions.join('; ')}`,
    ),
  ].join('\n');
}
