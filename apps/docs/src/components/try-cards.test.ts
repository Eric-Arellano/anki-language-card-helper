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
      'shulchan-front': ['שולחן טוב', 'שולחן טובה'],
      'lashevet-front': ['Show answer'],
      'sefer-front': ['book', 'he counted'],
    });
  });

  test('orders a word’s answers by their text, whichever is right', () => {
    const [word] = WORDS;
    if (word.wrong === undefined) throw new Error('The first word needs a wrong answer');
    const [front] = facesOf([{ ...word, right: word.wrong, wrong: word.right }]);
    expect(front.buttons.map(({ label, shows }) => [label, shows])).toEqual([
      ['שולחן טוב', 'shulchan-wrong'],
      ['שולחן טובה', 'shulchan-right'],
    ]);
  });

  test('replies to each answer, and leads back to the question or on to the next word', () => {
    const backs = faces.filter((face) => !face.id.endsWith('-front'));
    expect(backs.map(({ text }) => text)).toEqual(
      WORDS.flatMap(({ right, wrong }) => (wrong ? [right.reply, wrong.reply] : [right.reply])),
    );
    expect(backs.map(({ buttons }) => buttons.map(({ label, shows }) => [label, shows]))).toEqual([
      [
        ['Again', 'shulchan-front'],
        ['Next: לשבת', 'lashevet-front'],
      ],
      [
        ['Again', 'shulchan-front'],
        ['Next: לשבת', 'lashevet-front'],
      ],
      [
        ['Again', 'lashevet-front'],
        ['Next: ספר', 'sefer-front'],
      ],
      [
        ['Again', 'sefer-front'],
        ['Next: שולחן', 'shulchan-front'],
      ],
      [
        ['Again', 'sefer-front'],
        ['Next: שולחן', 'shulchan-front'],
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
      { id: 'shulchan-right', typed: 'שולחן טוב' },
      { id: 'shulchan-wrong', typed: 'שולחן טובה' },
      { id: 'lashevet-right', typed: 'לשבת ישב' },
    ]);
  });

  test('has each answer say the word, and a verb its past too', () => {
    const said = faces.flatMap(({ id, card }) =>
      Array.from(card.matchAll(/data-says="(.*?)"/g), ([, says]) => [id, says]),
    );
    expect(said).toEqual([
      ['shulchan-right', 'שֻׁלְחָן'],
      ['shulchan-wrong', 'שֻׁלְחָן'],
      ['lashevet-right', 'לָשֶׁבֶת יָשַׁב'],
      ['sefer-right', 'סֵפֶר'],
      ['sefer-wrong', 'סֵפֶר'],
    ]);
  });
});

describe('filledInFor', () => {
  test('gives each field the page names its value, under the page’s label', () => {
    expect(WORDS.map(filledInFor)).toEqual([
      [
        { label: 'With niqqud', value: 'שֻׁלְחָן' },
        { label: 'Gender', value: 'Masculine' },
        { label: 'Plural', value: 'שֻׁלְחָנוֹת' },
        { label: 'Root', value: 'ש־ל־ח' },
      ],
      [
        { label: 'To sit', value: 'לָשֶׁבֶת' },
        { label: 'He sat', value: 'יָשַׁב' },
        { label: 'He sits', value: 'יוֹשֵׁב' },
        { label: 'He will sit', value: 'יֵשֵׁב' },
        { label: 'Binyan', value: "pa'al" },
        { label: 'Root', value: 'י־ש־ב' },
      ],
      [
        { label: 'With niqqud', value: 'סֵפֶר' },
        { label: 'Gender', value: 'Masculine' },
        { label: 'Plural', value: 'סְפָרִים' },
      ],
    ]);
  });
});

// The first line of Anki's comparison.
function typedAnswer(card: string): string | undefined {
  return /<code id="typeans">(.*?)(?:<br>|<\/code>)/s.exec(card)?.[1].replace(/<[^>]+>/g, '');
}
