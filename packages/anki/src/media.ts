import { ankiFieldHtmlToTextarea, decodeHtmlEntities, textToAnkiFieldHtml } from './html.ts';

/** An `Images` field's HTML, or a variant prompt's images, from the names Anki stored them under. */
export function imagesToAnkiFieldHtml(filenames: readonly string[]): string {
  return filenames
    .map((filename) => {
      const src = textToAnkiFieldHtml(filename).replaceAll('"', '&quot;');
      return `<div><img src="${src}"></div>`;
    })
    .join('');
}

// A quoted attribute value may hold a `>`, as an `alt` copied from a page title can.
const IMG_TAG = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const SRC_ATTRIBUTE = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
// Anki's editor leaves an image in a `div`, sometimes with a `<br>` after it, and a prompt's text
// apart from its images by blank lines.
const EMPTY_DIV = /<div>(?:\s|&nbsp;|<br\s*\/?>)*<\/div>/gi;
const SPACE_AT_ENDS = /^(?:\s|&nbsp;|<br\s*\/?>)+|(?:\s|&nbsp;|<br\s*\/?>)+$/gi;

/**
 * `html`'s images by the names Anki stored them under, in order, and the HTML left around them,
 * without the wrappers and blank lines that held them. The one reader of image HTML.
 */
export function splitImages(html: string): { text: string; images: string[] } {
  const images: string[] = [];
  const withoutImages = html.replace(IMG_TAG, (tag) => {
    const [, doubleQuoted, singleQuoted, unquoted] = tag.match(SRC_ATTRIBUTE) ?? [];
    const src = doubleQuoted ?? singleQuoted ?? unquoted;
    // An image with no file isn't one Anki shows, so it stays in the text, where the human sees it.
    if (src === undefined) return tag;
    images.push(decodeHtmlEntities(src));
    return '';
  });
  return { text: withoutEmptyDivs(withoutImages).replace(SPACE_AT_ENDS, ''), images };
}

// Nested ones empty from the inside out: `<div><div></div></div>`.
function withoutEmptyDivs(html: string): string {
  const fewer = html.replace(EMPTY_DIV, '');
  return fewer === html ? html : withoutEmptyDivs(fewer);
}

/** An `Audio` field's value, from the name Anki stored the file under. */
export function soundToAnkiField(filename: string): string {
  return `[sound:${textToAnkiFieldHtml(filename)}]`;
}

/** The name of each file `soundToAnkiField` wrote into `value`, in order. */
export function soundsInAnkiField(value: string): string[] {
  return [...value.matchAll(/\[sound:([^\]]*)\]/g)].map(([, filename]) =>
    decodeHtmlEntities(filename ?? ''),
  );
}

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
