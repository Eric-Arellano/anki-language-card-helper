import { describe, expect, test } from 'vitest';
import { filledInFor, sidesOf, WORDS } from './try-cards.ts';

// The words here and the answers `showcase-try-cards.ts` typed are written apart, so check they agree.
test('says over the back what Anki marked as typed', () => {
  const typed = WORDS.map(({ id, back }) => ({ back, answer: typedAnswer(sidesOf(id).back) }));
  expect(typed.map(({ answer }) => answer)).toEqual(['עיר טובה', 'לשבת ישב', undefined, 'רכב טוב']);
  expect(typed.filter(({ back, answer }) => answer && !back.includes(answer))).toEqual([]);
});

test('has each answer say the word, and a verb its past too', () => {
  const said = WORDS.map(({ id }) => /data-says="(.*?)"/.exec(sidesOf(id).back)?.[1]);
  expect(said).toEqual(['עִיר', 'לָשֶׁבֶת יָשַׁב', 'סֵפֶר', 'רֶכֶב']);
});

describe('filledInFor', () => {
  test('gives each field the page names its value, under the page’s label', () => {
    expect(WORDS.map(filledInFor)).toEqual([
      [
        { label: 'With niqqud', value: 'עִיר' },
        { label: 'Gender', value: 'Feminine' },
        { label: 'Plural', value: 'עָרִים' },
      ],
      [
        { label: 'To sit', value: 'לָשֶׁבֶת' },
        { label: 'He sat', value: 'יָשַׁב' },
        { label: 'He will sit', value: 'יֵשֵׁב' },
        { label: 'Root', value: 'י־ש־ב' },
      ],
      [
        { label: 'With niqqud', value: 'סֵפֶר' },
        { label: 'Gender', value: 'Masculine' },
        { label: 'Plural', value: 'סְפָרִים' },
        { label: 'Hint', value: 'a noun, not “barber” or “border”' },
      ],
      [
        { label: 'In Hebrew', value: 'רֶכֶב' },
        { label: 'Gender', value: 'Masculine' },
        { label: 'Plural', value: 'רְכָבִים' },
      ],
    ]);
  });
});

// The first line of Anki's comparison.
function typedAnswer(card: string): string | undefined {
  return /<code id="typeans">(.*?)(?:<br>|<\/code>)/s.exec(card)?.[1].replace(/<[^>]+>/g, '');
}
