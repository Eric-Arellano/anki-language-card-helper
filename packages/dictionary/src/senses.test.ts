import { describe, expect, test } from 'vitest';
import {
  asidesTellApart,
  mentionedKeys,
  rewordFirstSense,
  senseKeys,
  sensesAsWritten,
  sharedSenses,
} from './senses.ts';

// The meanings are as notes in the deck or Wiktionary's definitions write them.
describe('senseKeys', () => {
  describe('for a meaning listing alternatives', () => {
    test('splits it at a comma, slash or semicolon', () => {
      expect(senseKeys(['beautiful, pleasant, pretty'])).toEqual([
        'beautiful',
        'pleasant',
        'pretty',
      ]);
      expect(senseKeys(['to speak / to talk'])).toEqual(['to speak', 'to talk']);
      expect(senseKeys(['to read; to call'])).toEqual(['to read', 'to call']);
    });

    test('splits it at an “or” between two words', () => {
      expect(senseKeys(['a road or street, especially a highway'])).toEqual([
        'road',
        'street',
        'especially a highway',
      ]);
      expect(senseKeys(['a grandstand or a stand'])).toEqual(['grandstand', 'stand']);
      expect(senseKeys(['to beat, scramble, or shuffle'])).toEqual([
        'to beat',
        'to scramble',
        'to shuffle',
      ]);
    });

    test('keeps an “or” that is part of a longer sense, or the sense itself', () => {
      expect(senseKeys(['a broke or penniless person'])).toEqual(['broke or penniless person']);
      expect(senseKeys(['or'])).toEqual(['or']);
      expect(senseKeys(['either, or'])).toEqual(['either', 'or']);
    });
  });

  describe('for a list that starts with a verb', () => {
    test('gives each sense its “to”', () => {
      expect(senseKeys(['to walk, go'])).toEqual(['to walk', 'to go']);
      expect(senseKeys(['(transitive) To send out, expel'])).toEqual(['to send out', 'to expel']);
      expect(senseKeys(['To lay or throw'])).toEqual(['to lay', 'to throw']);
    });

    test('gives none to the senses of another meaning', () => {
      expect(senseKeys(['to walk', 'path, road'])).toEqual(['to walk', 'path', 'road']);
    });

    test('takes no “to” for a verb’s before a pronoun or an article', () => {
      expect(senseKeys(['to me, for me'])).toEqual(['to me', 'for me']);
      expect(senseKeys(['to the left, leftward'])).toEqual(['to the left', 'leftward']);
      expect(senseKeys(['to, toward'])).toEqual(['to', 'toward']);
    });
  });

  describe('for a meaning with more than the sense', () => {
    test('leaves out what is in parentheses', () => {
      expect(senseKeys(['car (formal register)'])).toEqual(['car']);
      expect(senseKeys(['husband (not as common as בַּעַל)'])).toEqual(['husband']);
    });

    test('leaves out what is in square brackets or after a spaced dash', () => {
      expect(
        senseKeys(['car [formal]', 'vehicle - formal', 'bus – formal', 'van — formal']),
      ).toEqual(['car', 'vehicle', 'bus', 'van']);
      expect(senseKeys(['beautiful - of a person, pretty'])).toEqual(['beautiful', 'pretty']);
      expect(senseKeys(['T-shirt'])).toEqual(['t-shirt']);
    });

    test('leaves out parentheses inside parentheses', () => {
      expect(
        senseKeys(['cerium (a chemical element (symbol Ce) with an atomic number of 58, a metal)']),
      ).toEqual(['cerium']);
    });

    test('leaves out quotes and a closing stop', () => {
      expect(senseKeys(['"here is" / "here are"'])).toEqual(['here is', 'here are']);
      expect(senseKeys(['"Nice to meet you."'])).toEqual(['nice to meet you']);
    });

    test('leaves out the space before a stop that parentheses leave', () => {
      expect(senseKeys(['To know (a fact).'])).toEqual(['to know']);
    });

    test('leaves out a part of speech before a colon', () => {
      expect(senseKeys(['interjection: correct', 'adjective:'])).toEqual(['correct']);
      expect(senseKeys(['adjective: (of an action) just, right'])).toEqual(['just', 'right']);
    });

    test('leaves out the explanation after any other colon', () => {
      expect(senseKeys(['Finite: having an end.'])).toEqual(['finite']);
      expect(senseKeys(['To throw, to toss: to cause an object to move, rapidly.'])).toEqual([
        'to throw',
        'to toss',
      ]);
      expect(senseKeys(['midnight, 12:00 a.m.'])).toEqual(['midnight', '12:00 a.m']);
    });

    test('keeps what follows a colon after parentheses alone', () => {
      expect(senseKeys(['(historical): pioneer, halutz'])).toEqual(['pioneer', 'halutz']);
    });

    test('leaves out an article, but not the `to` of a verb', () => {
      expect(senseKeys(['a dog', 'the house', 'to go'])).toEqual(['dog', 'house', 'to go']);
    });
  });

  describe('for meanings repeating a sense', () => {
    test('lists it once, in lowercase', () => {
      expect(senseKeys(['Student', 'student'])).toEqual(['student']);
    });
  });

  describe('for blank meanings', () => {
    test('lists nothing', () => {
      expect(senseKeys(['', ' ', '()'])).toEqual([]);
    });
  });
});

describe('sensesAsWritten', () => {
  test('keeps the capitals, but no article or final stop', () => {
    // For לובי and גן.
    expect(sensesAsWritten('Libyan')).toEqual(['Libyan']);
    expect(sensesAsWritten('A garden.')).toEqual(['garden']);
  });

  test('writes a verb’s “to” in lowercase', () => {
    // For סופר.
    expect(sensesAsWritten('(of a story) To be told, to be recounted.')).toEqual([
      'to be told',
      'to be recounted',
    ]);
  });
});

// Wiktionary's definitions.
describe('mentionedKeys', () => {
  test.each<[string, string[]]>([
    // For רופא, קשה, שנה, רוח, אמר, התלבש, גן and דוקטור.
    ['medical doctor, physician', ['doctor']],
    ['hard (difficult)', ['difficult']],
    ['year (the time it takes for the Earth to complete one revolution)', []],
    ['A direction, a cardinal direction: any of north, south, east, or west.', []],
    ['to say, tell', []],
    ['to get dressed', ['dressed']],
    ['(dated or formal) A garden.', []],
    ['(colloquial) doctor', []],
  ])('of “%s” are %j', (definition, expected) => {
    expect(mentionedKeys(definition)).toEqual(expected);
  });
});

describe('sharedSenses', () => {
  test('lists the senses both list, as the first writes them', () => {
    expect(sharedSenses(['Car', 'vehicle'], ['car (informal register)'])).toEqual(['Car']);
  });

  test('compares whole senses, not words', () => {
    expect(sharedSenses(['to go'], ['to go away, depart'])).toEqual([]);
    expect(sharedSenses(['go'], ['to walk, go'])).toEqual([]);
    expect(sharedSenses(['car park'], ['car (formal register)'])).toEqual([]);
  });

  test('writes a verb with its “to”, though the list leaves it out', () => {
    expect(sharedSenses(['to walk, go'], ['To travel.', 'To go.'])).toEqual(['to go']);
  });

  test('writes a sense without what its meaning adds', () => {
    expect(sharedSenses(['a road or street, especially a highway'], ['a road, path'])).toEqual([
      'a road',
    ]);
    expect(sharedSenses(['To know (a fact).'], ['(transitive) To know (someone)'])).toEqual([
      'To know.',
    ]);
  });

  test('lists a sense once, however many times it is shared', () => {
    expect(sharedSenses(['man', 'Man'], ['man', 'husband'])).toEqual(['man']);
  });
});

describe('asidesTellApart', () => {
  test('needs an aside of our own, whatever the other word has', () => {
    expect(asidesTellApart(['boat (small)'], ['boat'])).toBe(true);
    expect(asidesTellApart(['boat'], ['boat (small)'])).toBe(false);
    expect(asidesTellApart(['car ()'], ['car'])).toBe(false);
  });

  test('reads an aside the same however it is punctuated', () => {
    expect(asidesTellApart(['boat - small'], ['boat'])).toBe(true);
    expect(asidesTellApart(['boat [small]'], ['boat'])).toBe(true);
    expect(asidesTellApart(['boat - small'], ['boat (small)'])).toBe(false);
  });

  test('needs an aside that the other word lacks', () => {
    expect(asidesTellApart(['boat (small)'], ['boat (large)'])).toBe(true);
    expect(asidesTellApart(['boat (very small)'], ['Boat (Very  small)'])).toBe(false);
  });

  test.each([
    ['car (formal register)', 'car'],
    ['car (formal register)', 'car (informal register)'],
    ['car (neutral register)', 'car (any vehicle)'],
    ['car (more informal)', 'car'],
    ['(colloquial) car', 'car'],
    ['car (colloquial, slang)', 'car'],
  ])('doesn’t count a label for the register: “%s” beside “%s”', (ours, theirs) => {
    expect(asidesTellApart([ours], [theirs])).toBe(false);
  });

  test('counts what an aside says beyond the register', () => {
    expect(asidesTellApart(['car (formal) (any vehicle)'], ['car (formal)'])).toBe(true);
    expect(asidesTellApart(['car (formal, any vehicle)'], ['car'])).toBe(true);
    expect(asidesTellApart(['dress (formal clothes)'], ['dress'])).toBe(true);
  });

  test('needs one for every shared sense', () => {
    const theirs = ['to read', 'to call'];
    expect(asidesTellApart(['to read (a book)', 'to call'], theirs)).toBe(false);
    expect(asidesTellApart(['to read (a book)', 'to call (a friend)'], theirs)).toBe(true);
  });

  test('ignores an aside on a meaning the other word lacks', () => {
    expect(asidesTellApart(['car', 'vehicle (any)'], ['car'])).toBe(false);
  });
});

describe('rewordFirstSense', () => {
  function shout(sense: string): string {
    return sense.toUpperCase();
  }

  test.each([
    ['table', 'TABLE'],
    ['to learn, to study', 'TO LEARN'],
    ['a road or street, especially a highway', 'A ROAD'],
    ['To want.', 'TO WANT'],
    [' ', ''],
    // The aside is about תכלת, which is another color.
    ['blue, a darker shade than תְּכֵלֶת (tchélet)', 'BLUE'],
  ])('of %j leaves out the other senses', (meaning, reworded) => {
    expect(rewordFirstSense(meaning, shout)).toBe(reworded);
  });

  test.each([
    ['(Modern Israeli) street', '(Modern Israeli) STREET'],
    ['table (piece of furniture), desk', 'TABLE (piece of furniture)'],
    ['infant, baby (male)', 'INFANT (male)'],
    ['basil (a plant (Ocimum basilicum))', 'BASIL (a plant (Ocimum basilicum))'],
    [
      '(countable) night (the time when the Sun is below the horizon when the sky is dark)',
      '(countable) NIGHT (the time when the Sun is below the horizon when the sky is dark)',
    ],
    ['Day: the period between dawn and dusk.', 'DAY: the period between dawn and dusk'],
    ['A time: an instance, an occurrence.', 'A TIME: an instance, an occurrence'],
    [
      'light, visible light: electromagnetic radiation of a frequency perceptible to the eye',
      'LIGHT: electromagnetic radiation of a frequency perceptible to the eye',
    ],
    ['interjection: correct', 'interjection: CORRECT'],
    ['(semantics)', '(semantics)'],
  ])('of %j keeps what may tell two words apart', (meaning, reworded) => {
    expect(rewordFirstSense(meaning, shout)).toBe(reworded);
  });
});
