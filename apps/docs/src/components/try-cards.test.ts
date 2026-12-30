import { describe, expect, test } from 'vitest';
import { facesOf, filledInFor, firstFaceId, WORDS } from './try-cards.ts';

describe('facesOf', () => {
  const faces = facesOf(WORDS);

  test('gives each face an ID of its own', () => {
    expect(new Set(faces.map((face) => face.id)).size).toBe(faces.length);
  });

  test('has every button lead to a face', () => {
    const ids = faces.map((face) => face.id);
    const targets = [
      ...WORDS.map(firstFaceId),
      ...faces.flatMap((face) => face.buttons.map((button) => button.shows)),
    ];
    expect(targets.filter((target) => !ids.includes(target))).toEqual([]);
  });

  test('offers each answer, and only “Show answer” where there is one', () => {
    const labels = Object.fromEntries(
      faces
        .filter((face) => face.id.endsWith('-front'))
        .map((face) => [face.id, face.buttons.map((button) => button.label)]),
    );
    expect(labels).toEqual({
      'ir-front': ['עיר טוב', 'עיר טובה'],
      'lashevet-front': ['Show answer'],
      'sefer-front': ['book', 'he counted'],
      'rechev-front': ['מכונית טובה', 'רכב טוב'],
    });
  });

  test('orders a word’s answers by their text, whichever is right', () => {
    const [word] = WORDS;
    if (word.wrong === undefined) throw new Error('The first word needs a wrong answer');
    const [front] = facesOf([{ ...word, right: word.wrong, wrong: word.right }]);
    expect(front.buttons.map(({ label, shows }) => [label, shows])).toEqual([
      ['עיר טוב', 'ir-right'],
      ['עיר טובה', 'ir-wrong'],
    ]);
  });

  test('replies to each answer, and leads back to the question or on to the next word', () => {
    const backs = faces.filter((face) => !face.id.endsWith('-front'));
    expect(backs.map(({ text }) => text)).toEqual(
      WORDS.flatMap(({ right, wrong }) =>
        (wrong ? [right, wrong] : [right])
          .toSorted((a, b) => (a.text < b.text ? -1 : 1))
          .map(({ reply }) => reply),
      ),
    );
    expect(backs.map(({ buttons }) => buttons.map(({ label, shows }) => [label, shows]))).toEqual([
      [
        ['Again', 'ir-front'],
        ['Next: ישב', 'lashevet-front'],
      ],
      [
        ['Again', 'ir-front'],
        ['Next: ישב', 'lashevet-front'],
      ],
      [
        ['Again', 'lashevet-front'],
        ['Next: ספר', 'sefer-front'],
      ],
      [
        ['Again', 'sefer-front'],
        ['Next: car', 'rechev-front'],
      ],
      [
        ['Again', 'sefer-front'],
        ['Next: car', 'rechev-front'],
      ],
      [
        ['Again', 'rechev-front'],
        ['Next: עיר', 'ir-front'],
      ],
      [
        ['Again', 'rechev-front'],
        ['Next: עיר', 'ir-front'],
      ],
    ]);
  });

  // The words here and the answers `showcase-try-cards.ts` typed are written apart, so check they
  // agree.
  test('shows the card Anki marked for the answer its button names', () => {
    const typed = faces
      .map((face) => ({ id: face.id, typed: typedAnswer(face.card) }))
      .filter((face) => face.typed !== undefined);
    expect(typed).toEqual([
      // Anki marks a missing letter with a dash.
      { id: 'ir-wrong', typed: 'עיר טוב-' },
      { id: 'ir-right', typed: 'עיר טובה' },
      { id: 'lashevet-right', typed: 'לשבת ישב' },
      { id: 'rechev-wrong', typed: 'מכונית טובה' },
      { id: 'rechev-right', typed: 'רכב טוב' },
    ]);
  });

  test('has each answer say the word, and a verb its past too', () => {
    const said = faces.flatMap(({ id, card }) =>
      Array.from(card.matchAll(/data-says="(.*?)"/g), ([, says]) => [id, says]),
    );
    expect(said).toEqual([
      ['ir-wrong', 'עִיר'],
      ['ir-right', 'עִיר'],
      ['lashevet-right', 'לָשֶׁבֶת יָשַׁב'],
      ['sefer-right', 'סֵפֶר'],
      ['sefer-wrong', 'סֵפֶר'],
      ['rechev-wrong', 'רֶכֶב'],
      ['rechev-right', 'רֶכֶב'],
    ]);
  });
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
