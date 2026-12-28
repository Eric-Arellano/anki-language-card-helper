import { describe, expect, test } from 'vitest';
import { asidesTellApart, senseKeys, sharedSenses } from './meanings.ts';

// The meanings are as notes in the deck write them.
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

    test('leaves out quotes and a closing stop', () => {
      expect(senseKeys(['"here is" / "here are"'])).toEqual(['here is', 'here are']);
      expect(senseKeys(['"Nice to meet you."'])).toEqual(['nice to meet you']);
    });

    test('leaves out a part of speech before a colon', () => {
      expect(senseKeys(['interjection: correct', 'adjective:'])).toEqual(['correct']);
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

describe('sharedSenses', () => {
  test('lists the senses both list, as the first writes them', () => {
    expect(sharedSenses(['Car', 'vehicle'], ['car (informal register)'])).toEqual(['Car']);
  });

  test('compares whole senses, not words', () => {
    expect(sharedSenses(['to go'], ['to walk, go', 'to go away, depart'])).toEqual([]);
    expect(sharedSenses(['car park'], ['car (formal register)'])).toEqual([]);
  });

  test('lists a sense once, however many times it is shared', () => {
    expect(sharedSenses(['man', 'Man'], ['man', 'husband'])).toEqual(['man']);
  });
});

describe('asidesTellApart', () => {
  test('needs an aside of our own, whatever the other word has', () => {
    expect(asidesTellApart(['car (formal register)'], ['car'])).toBe(true);
    expect(asidesTellApart(['car'], ['car (formal register)'])).toBe(false);
    expect(asidesTellApart(['car ()'], ['car'])).toBe(false);
  });

  test('reads an aside the same however it is punctuated', () => {
    expect(asidesTellApart(['car - formal'], ['car'])).toBe(true);
    expect(asidesTellApart(['car [formal]'], ['car'])).toBe(true);
    expect(asidesTellApart(['car - formal'], ['car (formal)'])).toBe(false);
  });

  test('needs an aside that the other word lacks', () => {
    expect(asidesTellApart(['car (formal register)'], ['car (informal register)'])).toBe(true);
    expect(asidesTellApart(['car (formal register)'], ['Car (Formal  register)'])).toBe(false);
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
