import { withoutDirectionControls } from './marks.ts';

// Sources order combining marks differently, so pointed text is compared, never displayed,
// after NFC.
export function isSamePointedText(a: string, b: string): boolean {
  return a.normalize('NFC') === b.normalize('NFC');
}

// How a word is chanted or stressed, not which word it is: cantillation, the meteg, the rafe and
// the dots over and under a letter.
const CHANT_AND_STRESS = /[\u0591-\u05AF\u05BD\u05BF\u05C4\u05C5]/g;

/**
 * `pointed` as it is read aloud, for comparing and never for display. It leaves out what two pointings of
 * one word may differ in. Unicode has a qamats qatan and a vav's holam haser of their own, which most
 * sources write as a plain qamats and holam. And a source may point the ktiv male spelling, whose vowel
 * letters another leaves out: `שָׁחוֹר` and `שָׁחֹר`, `שׁוּלְחָן` and `שֻׁלְחָן`, `דִּיבֵּר` and `דִּבֵּר`. A ו followed
 * straight by a dagesh is a shuruk, as in `plural.ts`.
 */
export function toReadingKey(pointed: string): string {
  return (
    withoutDirectionControls(pointed)
      .normalize('NFC')
      .replace(CHANT_AND_STRESS, '')
      .replaceAll('\u05C7', '\u05B8')
      .replaceAll('\u05BA', '\u05B9')
      .replace(/ו\u05B9/g, '\u05B9')
      .replace(/ו\u05BC(?![\u05B0-\u05BB])/g, '\u05BB')
      .replace(/(?<=[\u05B4\u05B5][\u05BC\u05C1\u05C2]*)י(?![\u05B0-\u05BC])/g, '')
      // A vowel moved onto the letter before it may now sit out of NFC's order.
      .normalize('NFC')
      .trim()
  );
}

/** Whether two pointed spellings are read aloud the same, so are one word pointed two ways. */
export function isSameReading(a: string, b: string): boolean {
  return toReadingKey(a) === toReadingKey(b);
}

export function includesPointedText(text: string, part: string): boolean {
  return text.normalize('NFC').includes(part.normalize('NFC'));
}

/** `values` without any that repeat an earlier one, spelled as each was first given. */
export function uniquePointedText(values: readonly string[]): string[] {
  return values.filter(
    (value, index) => values.findIndex((other) => isSamePointedText(other, value)) === index,
  );
}
