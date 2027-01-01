import { readFileSync } from 'node:fs';
import bayit from '@anki-hebrew/tests/fixtures/anki/notes-info-bayit.json' with { type: 'json' };
import ima from '@anki-hebrew/tests/fixtures/anki/notes-info-ima.json' with { type: 'json' };
import kelevChatulDag from '@anki-hebrew/tests/fixtures/anki/notes-info-kelev-chatul-dag.json' with {
  type: 'json',
};
import lalechet from '@anki-hebrew/tests/fixtures/anki/notes-info-lalechet.json' with {
  type: 'json',
};
import mechonitOto from '@anki-hebrew/tests/fixtures/anki/notes-info-mechonit-oto.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { CARD_TYPES, type CardType, cardsAddedBy, cardsMadeBy } from './card-types.ts';
import { type FieldKey, type FieldValues, fieldKeyNamed, fromAnkiFields } from './note-type.ts';
import { realNote } from './testing/real-notes.ts';

describe('cardsMadeBy', () => {
  // Each note as Anki answered with it, cards and all.
  test.each(
    [...kelevChatulDag, ...bayit, ...ima, ...lalechet, ...mechonitOto].map(({ fields, cards }) => [
      fields.Word.value,
      fields,
      cards.length,
    ]),
  )('makes as many cards as Anki made for %s', (_, fields, count) => {
    const values = Object.fromEntries(
      Object.entries(fields).map(([name, { value }]) => [name, value]),
    );
    expect(cardsMadeBy(fromAnkiFields(values))).toHaveLength(count);
  });

  describe('for a word with a tricky form', () => {
    const kelev = fromAnkiFields(realNote('כלב'));

    test("makes the tricky form's card", () => {
      expect(cardsMadeBy(kelev)).toEqual(['Reading', 'Writing', 'Listening', 'Tricky form 1']);
    });

    test.each<[string, FieldValues]>([
      ['its answer', { trickyForm1Answer: '' }],
      ['its prompt', { trickyForm1Prompt: '' }],
      ['all but a line break in its answer', { trickyForm1Answer: ' <br> ' }],
      ['all but an empty line in its answer', { trickyForm1Answer: '<div><br></div>' }],
    ])('makes no card for a tricky form without %s', (_, blanked) => {
      expect(cardsMadeBy({ ...kelev, ...blanked })).toEqual(['Reading', 'Writing', 'Listening']);
    });

    test("makes the second tricky form's card once it has an answer and a prompt", () => {
      const both = { ...kelev, trickyForm2Prompt: 'male dogs', trickyForm2Answer: 'כְּלָבִים' };
      expect(cardsMadeBy(both)).toEqual(CARD_TYPES);
    });
  });

  describe("against the note type's front templates", () => {
    const fronts = Object.fromEntries(
      CARD_TYPES.map((cardType) => [
        cardType,
        readFileSync(new URL(`note-type/${cardType}.front.html`, import.meta.url), 'utf8'),
      ]),
    ) as Record<CardType, string>;
    const shown = [...new Set(Object.values(fronts).flatMap(fieldsIn))];

    test('names only fields of the note type', () => {
      expect(shown.filter((name) => fieldKeyNamed(name) === undefined)).toEqual([]);
    });

    // Every combination of the fields the fronts show filled or blank.
    test('makes each card Anki would', () => {
      const keys = shown.map((name) => fieldKeyNamed(name) as FieldKey);
      const mismatches = Array.from({ length: 2 ** keys.length }, (_, combination) => {
        const filled = new Set(shown.filter((_, bit) => combination & (1 << bit)));
        const fields = Object.fromEntries(
          keys.map((key, bit) => [key, combination & (1 << bit) ? 'x' : '']),
        );
        const anki = CARD_TYPES.filter((cardType) => ankiMakes(fronts[cardType], filled));
        return { filled: [...filled], anki, ours: cardsMadeBy(fields) };
      }).filter(({ anki, ours }) => JSON.stringify(anki) !== JSON.stringify(ours));
      expect(mismatches).toEqual([]);
    });
  });
});

describe('cardsAddedBy', () => {
  const kelev = fromAnkiFields(realNote('כלב'));
  const withoutTrickyForm = { ...kelev, trickyForm1Answer: '' };

  test('adds every card of a new note', () => {
    expect(cardsAddedBy({}, kelev)).toEqual(['Reading', 'Writing', 'Listening', 'Tricky form 1']);
  });

  test('adds only the cards an edit makes possible', () => {
    expect(cardsAddedBy(withoutTrickyForm, kelev)).toEqual(['Tricky form 1']);
  });

  test('adds none when a field empties', () => {
    expect(cardsAddedBy(kelev, withoutTrickyForm)).toEqual([]);
  });
});

type TemplateNode =
  | { kind: 'field'; name: string }
  | { kind: 'section'; name: string; negated: boolean; children: TemplateNode[] };

// Anki's template syntax as far as our fronts use it: `{{Field}}` and `{{filter:Field}}`, a
// section `{{#Field}}…{{/Field}}`, and an inverted one `{{^Field}}…{{/Field}}`.
function parseTemplate(template: string): TemplateNode[] {
  const root: TemplateNode[] = [];
  const open: TemplateNode[][] = [root];
  for (const [, tag = ''] of template.matchAll(/\{\{(.*?)\}\}/gs)) {
    const children = open.at(-1) ?? root;
    const sigil = tag[0];
    if (sigil === '/') {
      open.pop();
    } else if (sigil === '#' || sigil === '^') {
      const section: TemplateNode = {
        kind: 'section',
        name: tag.slice(1).trim(),
        negated: sigil === '^',
        children: [],
      };
      children.push(section);
      open.push(section.children);
    } else {
      children.push({ kind: 'field', name: tag.split(':').at(-1)?.trim() ?? '' });
    }
  }
  return root;
}

function fieldsIn(template: string): string[] {
  function names(nodes: TemplateNode[]): string[] {
    return nodes.flatMap((node) =>
      node.kind === 'field' ? [node.name] : [node.name, ...names(node.children)],
    );
  }
  return names(parseTemplate(template));
}

// Anki's own rule, from `template_is_empty` in its `rslib/src/template.rs`: a front makes a card
// when it would show a filled field. A section counts only when its field is filled, and its
// contents only then. An inverted section's contents count whatever its field holds.
function ankiMakes(front: string, filled: ReadonlySet<string>): boolean {
  function showsAField(nodes: TemplateNode[]): boolean {
    return nodes.some((node) => {
      if (node.kind === 'field') return filled.has(node.name);
      if (!node.negated && !filled.has(node.name)) return false;
      return showsAField(node.children);
    });
  }
  return showsAField(parseTemplate(front));
}
