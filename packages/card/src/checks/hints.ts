import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { hasLatinLetters } from '@anki-hebrew/hebrew/letters.ts';

/** Whether a Reading hint, as Anki field HTML, shows any English, which could give the answer away. */
export function readingHintHasEnglish(html: string): boolean {
  // Its text only, since `<b>` and `&nbsp;` have Latin letters too.
  return hasLatinLetters(ankiFieldHtmlToText(html));
}
