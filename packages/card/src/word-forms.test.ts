import { describe, expect, test } from 'vitest';
import { type CardInputsDraft, emptyInputsDraft } from './inputs.ts';
import { labeledForms, wordUsage } from './word-forms.ts';

describe('labeledForms', () => {
  const blank = emptyInputsDraft();

  function inputsFor(partOfSpeech: CardInputsDraft['partOfSpeech']): CardInputsDraft {
    return {
      ...blank,
      partOfSpeech,
      noun: {
        gender: 'm',
        pluralOnly: false,
        plural: 'כְּלָבִים',
        feminine: ' כַּלְבָּה ',
        femininePlural: 'כְּלָבוֹת',
      },
      verb: { ...blank.verb, pastPointed: 'הָלַךְ', present: 'הוֹלֵךְ', future: 'יֵלֵךְ' },
      adjective: { feminine: 'גְּדוֹלָה', masculinePlural: 'גְּדוֹלִים', femininePlural: 'גְּדוֹלוֹת' },
    };
  }

  test.each([
    [
      'noun',
      [
        { label: 'plural', form: 'כְּלָבִים' },
        { label: 'feminine', form: 'כַּלְבָּה' },
        { label: 'feminine plural', form: 'כְּלָבוֹת' },
      ],
    ],
    [
      'verb',
      [
        { label: 'past (he)', form: 'הָלַךְ' },
        { label: 'present (he)', form: 'הוֹלֵךְ' },
        { label: 'future (he)', form: 'יֵלֵךְ' },
      ],
    ],
    [
      'adjective',
      [
        { label: 'feminine', form: 'גְּדוֹלָה' },
        { label: 'masculine plural', form: 'גְּדוֹלִים' },
        { label: 'feminine plural', form: 'גְּדוֹלוֹת' },
      ],
    ],
    ['adverb', []],
    ['phrase', []],
    [undefined, []],
  ] as const)('labels a %s’s forms, trimmed', (partOfSpeech, forms) => {
    expect(labeledForms(inputsFor(partOfSpeech), 'me: לְפָנַי')).toEqual(forms);
  });

  test('leaves out a blank form', () => {
    const inputs = inputsFor('noun');
    const noun = { ...inputs.noun, feminine: ' ', femininePlural: '' };
    expect(labeledForms({ ...inputs, noun }, '')).toEqual([{ label: 'plural', form: 'כְּלָבִים' }]);
  });

  describe('when the grammar hides a form that the draft keeps', () => {
    test.each([
      ['a noun changed to feminine', { gender: 'f' }, [{ label: 'plural', form: 'כְּלָבִים' }]],
      ['a noun that is only plural', { pluralOnly: true }, []],
      ['a noun with no gender yet', { gender: undefined }, []],
    ] as const)('leaves it out of %s', (_, change, forms) => {
      const inputs = inputsFor('noun');
      expect(labeledForms({ ...inputs, noun: { ...inputs.noun, ...change } }, '')).toEqual(forms);
    });

    test('leaves the past out of a verb changed to pu’al', () => {
      const inputs = inputsFor('verb');
      expect(
        labeledForms({ ...inputs, verb: { ...inputs.verb, binyan: "pu'al" } }, '').map(
          ({ label }) => label,
        ),
      ).toEqual(['present (he)', 'future (he)']);
    });
  });

  describe.each(['preposition', 'other'] as const)('for a %s', (partOfSpeech) => {
    test('labels each line of Forms by its own label', () => {
      expect(
        labeledForms(inputsFor(partOfSpeech), 'me: לְפָנַי\nbefore a noun:  שְׁנֵי \n\nus:'),
      ).toEqual([
        { label: 'me', form: 'לְפָנַי' },
        { label: 'before a noun', form: 'שְׁנֵי' },
      ]);
    });

    test('gives a line with no label a blank one', () => {
      expect(labeledForms(inputsFor(partOfSpeech), 'לְפָנַי')).toEqual([{ label: '', form: 'לְפָנַי' }]);
    });
  });
});

describe('wordUsage', () => {
  const ledaber: CardInputsDraft = {
    ...emptyInputsDraft(),
    word: 'לדבר',
    wordPointed: 'לְדַבֵּר',
    partOfSpeech: 'verb',
    root: 'ד.ב.ר',
    verb: { ...emptyInputsDraft().verb, present: 'מְדַבֵּר' },
  };

  test('gives the word, pointed and not, its other forms, and a verb’s root', () => {
    expect(wordUsage(ledaber, '')).toEqual({
      forms: ['לדבר', 'לְדַבֵּר', 'מְדַבֵּר'],
      root: 'ד־ב־ר',
    });
  });

  test.each(['noun', 'adjective'] as const)('leaves out a %s’s root', (partOfSpeech) => {
    expect(wordUsage({ ...ledaber, partOfSpeech }, '').root).toBeUndefined();
  });

  test('takes a preposition’s forms from the Forms field', () => {
    const lifnei = { ...emptyInputsDraft(), word: 'לפני', partOfSpeech: 'preposition' } as const;
    expect(wordUsage(lifnei, 'me: לְפָנַי').forms).toEqual(['לפני', '', 'לְפָנַי']);
  });
});
