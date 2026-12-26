import styling from '@anki-hebrew/tests/fixtures/anki/model-styling-hebrew.json' with {
  type: 'json',
};
import templates from '@anki-hebrew/tests/fixtures/anki/model-templates-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import {
  compareParts,
  hashPart,
  parseVersions,
  recordVersions,
  snapshotFiles,
  staleTemplateFiles,
} from './note-type-snapshot.ts';

describe('snapshotFiles', () => {
  test('gives each side of each card type and the Styling a file holding its exact text', () => {
    const files = snapshotFiles(templates, styling.css);
    expect(Object.keys(files).sort()).toEqual([
      'Listening.back.html',
      'Listening.front.html',
      'Reading.back.html',
      'Reading.front.html',
      'Variant 1.back.html',
      'Variant 1.front.html',
      'Variant 2.back.html',
      'Variant 2.front.html',
      'Writing.back.html',
      'Writing.front.html',
      'styling.css',
    ]);
    expect(files['Writing.front.html']).toBe(templates.Writing.Front);
    expect(files['Variant 2.back.html']).toBe(templates['Variant 2'].Back);
    expect(files['styling.css']).toBe(styling.css);
  });

  test.each(['../Reading', 'cards/Reading', 'cards\\Reading', '.Reading'])(
    'refuses a card type named %s',
    (cardType) => {
      expect(() => snapshotFiles({ [cardType]: templates.Reading }, styling.css)).toThrow(cardType);
    },
  );
});

describe('hashPart', () => {
  test('ignores line endings', async () => {
    expect(await hashPart(styling.css.replaceAll('\n', '\r\n'))).toBe(await hashPart(styling.css));
  });

  test('tells apart texts that differ', async () => {
    expect(await hashPart(templates.Reading.Front)).not.toBe(
      await hashPart(templates.Reading.Back),
    );
  });

  test('is SHA-256 in hex', async () => {
    expect(await hashPart('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});

describe('parseVersions', () => {
  test('reads the versions of each part', () => {
    expect(parseVersions('{"styling.css": ["a1", "b2"]}')).toEqual({ 'styling.css': ['a1', 'b2'] });
  });

  test('starts empty before the first snapshot', () => {
    expect(parseVersions(undefined)).toEqual({});
  });

  test('refuses a file in another shape', () => {
    expect(() => parseVersions('{"styling.css": "a1"}')).toThrow();
  });
});

describe('recordVersions', () => {
  test('starts a new part with its one version', () => {
    expect(recordVersions({}, { 'Reading.front.html': 'a1' })).toEqual({
      'Reading.front.html': ['a1'],
    });
  });

  test('appends a changed part after its older versions', () => {
    expect(
      recordVersions({ 'styling.css': ['a1', 'b2'] }, { 'styling.css': 'c3' })['styling.css'],
    ).toEqual(['a1', 'b2', 'c3']);
  });

  test('leaves an unchanged part, or one changed back, as it was', () => {
    const previous = { 'styling.css': ['a1', 'b2'] };
    expect(recordVersions(previous, { 'styling.css': 'b2' })).toEqual(previous);
    expect(recordVersions(previous, { 'styling.css': 'a1' })).toEqual(previous);
  });

  test('keeps the versions of a card type Anki no longer has', () => {
    expect(
      recordVersions({ 'Variant 3.front.html': ['a1'] }, { 'Reading.front.html': 'b2' }),
    ).toEqual({ 'Reading.front.html': ['b2'], 'Variant 3.front.html': ['a1'] });
  });

  test('sorts the parts by file name', () => {
    const versions = recordVersions({ 'styling.css': ['a1'] }, { 'Listening.back.html': 'b2' });
    expect(Object.keys(versions)).toEqual(['Listening.back.html', 'styling.css']);
  });
});

describe('compareParts', () => {
  const previous = { 'styling.css': ['a1', 'b2'] };

  test('calls a part unchanged when Anki has what its file holds', () => {
    expect(compareParts(previous, { 'styling.css': 'b2' }, { 'styling.css': 'b2' })).toEqual({
      'styling.css': 'unchanged',
    });
  });

  test('calls a part new when no snapshot has recorded its version', () => {
    expect(compareParts(previous, { 'styling.css': 'c3' }, { 'styling.css': 'b2' })).toEqual({
      'styling.css': 'new',
    });
  });

  test('calls a part earlier when Anki has a version an older snapshot recorded', () => {
    expect(compareParts(previous, { 'styling.css': 'a1' }, { 'styling.css': 'b2' })).toEqual({
      'styling.css': 'earlier',
    });
  });

  test('calls a card type with no file yet new', () => {
    expect(compareParts({}, { 'Variant 3.front.html': 'a1' }, {})).toEqual({
      'Variant 3.front.html': 'new',
    });
  });
});

describe('staleTemplateFiles', () => {
  test('names the template files of card types missing from the snapshot', () => {
    const snapshot = snapshotFiles(templates, styling.css);
    expect(
      staleTemplateFiles(
        [
          'Reading.front.html',
          'Variant 3.front.html',
          'Variant 3.back.html',
          'styling.css',
          'versions.json',
        ],
        snapshot,
      ),
    ).toEqual(['Variant 3.front.html', 'Variant 3.back.html']);
  });
});
