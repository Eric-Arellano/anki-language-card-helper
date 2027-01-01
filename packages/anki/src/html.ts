// A Map, not an object literal, so `&constructor;` can't find something on the prototype.
const CHAR_BY_NAMED_ENTITY = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
]);

/** `entityBody` is what sits between `&` and `;`: a name, `#123` or `#x7B`. */
function decodeHtmlEntity(wholeEntity: string, entityBody: string): string {
  if (!entityBody.startsWith('#')) return CHAR_BY_NAMED_ENTITY.get(entityBody) ?? wholeEntity;
  const codePoint = /^#x/i.test(entityBody)
    ? Number.parseInt(entityBody.slice(2), 16)
    : Number.parseInt(entityBody.slice(1), 10);
  return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : wholeEntity;
}

const LINE_BREAK = /<br\s*\/?>/gi;

/** `text` with each entity it holds as the character it stands for. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeHtmlEntity);
}

/** The text an Anki field shows, from the HTML Anki stores. */
export function ankiFieldHtmlToText(html: string): string {
  return decodeHtmlEntities(html.replace(LINE_BREAK, ' ').replace(/<[^>]*>/g, '')).trim();
}

/** The HTML of each line of an Anki field, blank ones included. */
export function splitAtLineBreaks(html: string): string[] {
  return html.split(LINE_BREAK);
}

/** Plain text as Anki field HTML, so a `<` or `&` the learner typed shows as itself. */
export function textToAnkiFieldHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** A textarea's value as Anki field HTML: the learner may type HTML, and a new line is a `<br>`. */
export function textareaToAnkiFieldHtml(value: string): string {
  return value.replace(/\r?\n/g, '<br>');
}

/** Anki field HTML as a textarea shows it, undoing `textareaToAnkiFieldHtml`. */
export function ankiFieldHtmlToTextarea(html: string): string {
  return html.replace(LINE_BREAK, '\n');
}
