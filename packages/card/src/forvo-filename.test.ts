import { describe, expect, test } from 'vitest';
import { forvoDownloadOf, recordedFormNamedBy } from './forvo-filename.ts';

describe('forvoDownloadOf', () => {
  test('stores a download under its own name', () => {
    expect(forvoDownloadOf('pronunciation_he_דג.mp3', 'דג')).toEqual({
      filename: 'pronunciation_he_דג.mp3',
      storeAs: 'pronunciation_he_דג.mp3',
    });
  });

  test("stores a browser's second copy without its suffix", () => {
    expect(forvoDownloadOf('pronunciation_he_דג (1).mp3', 'דג')).toEqual({
      filename: 'pronunciation_he_דג (1).mp3',
      storeAs: 'pronunciation_he_דג.mp3',
    });
  });

  test('reads an underscore as a space', () => {
    expect(forvoDownloadOf('pronunciation_he_בית_ספר.mp3', 'בית ספר')?.storeAs).toBe(
      'pronunciation_he_בית_ספר.mp3',
    );
  });

  test('matches a pointed name to the word as typed', () => {
    expect(forvoDownloadOf('pronunciation_he_מָלוֹן.mp3', 'מלון')?.storeAs).toBe(
      'pronunciation_he_מָלוֹן.mp3',
    );
  });

  test('matches a decomposed name', () => {
    const decomposed = 'pronunciation_he_מָלוֹן.mp3'.normalize('NFD');
    expect(forvoDownloadOf(decomposed, 'מָלוֹן')?.filename).toBe(decomposed);
  });

  test.each([
    ['another word', 'pronunciation_he_דגל.mp3'],
    ['a download in progress', 'pronunciation_he_דג.mp3.crdownload'],
    ['another language', 'pronunciation_en_דג.mp3'],
    ['another file', 'דג.mp3'],
  ])('ignores %s', (_, filename) => {
    expect(forvoDownloadOf(filename, 'דג')).toBeUndefined();
  });
});

describe('recordedFormNamedBy', () => {
  const spellings = [
    { form: 'word', spelling: 'ללכת' },
    { form: 'verbPast', spelling: 'הלך' },
  ] as const;

  test.each([
    ['pronunciation_he_ללכת.mp3', 'word'],
    ['pronunciation_he_הלך.mp3', 'verbPast'],
    ['pronunciation_he_הלך (1).mp3', 'verbPast'],
    ['pronunciation_he_הָלַךְ.mp3', 'verbPast'],
  ])('names the form %s spells', (filename, form) => {
    expect(recordedFormNamedBy(filename, spellings)).toBe(form);
  });

  test.each([
    ['another word', 'pronunciation_he_דג.mp3'],
    ['a name Forvo did not give', 'recording.mp3'],
  ])('names nothing for %s', (_, filename) => {
    expect(recordedFormNamedBy(filename, spellings)).toBeUndefined();
  });

  test('names nothing when both forms share the spelling', () => {
    expect(
      recordedFormNamedBy('pronunciation_he_דג.mp3', [
        { form: 'word', spelling: 'דג' },
        { form: 'verbPast', spelling: 'דג' },
      ]),
    ).toBeUndefined();
  });
});
