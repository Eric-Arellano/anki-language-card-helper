import { ankiFieldHtmlToTextarea, decodeHtmlEntities } from './html.ts';
import { splitImages } from './media.ts';

export type TextRun = { text: string; bold: boolean };

/** `runs` with neighbours alike in boldness joined, and no space at either end. */
function tidied(runs: readonly TextRun[]): TextRun[] {
  const joined = runs.reduce<TextRun[]>((sofar, { text, bold }) => {
    const previous = sofar.at(-1);
    if (previous?.bold === bold) previous.text += text;
    else sofar.push({ text, bold });
    return sofar;
  }, []);
  return joined
    .map(({ text, bold }, index) => {
      const fromStart = index === 0 ? text.trimStart() : text;
      return { text: index === joined.length - 1 ? fromStart.trimEnd() : fromStart, bold };
    })
    .filter(({ text }) => text !== '');
}

/**
 * The lines a field shows on a card, bold where the card is, with each recording and image named by
 * its file, for a reader who doesn't know HTML. A change in any other markup reads the same.
 */
export function ankiFieldAsLinesOfRuns(html: string): TextRun[][] {
  const { text, images } = splitImages(html);
  const pieces = ankiFieldHtmlToTextarea(text)
    .replace(/<\/?div\b[^>]*>/gi, '\n')
    .replace(/\[sound:([^\]]*)\]/g, '\nRecording: $1\n')
    .split(/(<[^>]*>|\n)/);
  const lines: TextRun[][] = [[]];
  let boldDepth = 0;
  for (const piece of pieces) {
    if (piece === '\n') lines.push([]);
    else if (/^<(?:b|strong)(?:\s[^>]*)?>$/i.test(piece)) boldDepth += 1;
    else if (/^<\/(?:b|strong)\s*>$/i.test(piece)) boldDepth = Math.max(0, boldDepth - 1);
    else if (!/^<[^>]*>$/.test(piece) && piece !== '') {
      lines.at(-1)?.push({ text: decodeHtmlEntities(piece), bold: boldDepth > 0 });
    }
  }
  return [
    ...lines.map(tidied).filter((line) => line.length > 0),
    ...images.map((image) => [{ text: `Image: ${image}`, bold: false }]),
  ];
}

/** `ankiFieldAsLinesOfRuns` as plain text. */
export function ankiFieldAsLines(html: string): string[] {
  return ankiFieldAsLinesOfRuns(html).map((runs) => runs.map(({ text }) => text).join(''));
}
