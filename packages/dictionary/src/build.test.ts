import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildIndex } from './build.ts';
import { DICTIONARY_FIXTURE } from './testing/dictionary-index.ts';

const fixtureLines = readFileSync(DICTIONARY_FIXTURE, 'utf8').trim().split('\n').length;

let directory: string;
let paths: { source: string; index: string };

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'hebrew-build-'));
  paths = { source: join(directory, 'hebrew.jsonl'), index: join(directory, 'hebrew.sqlite') };
});

afterEach(() => rmSync(directory, { recursive: true }));

describe('buildIndex', () => {
  describe('for a file with blank and broken lines', () => {
    test('skips the blank ones and counts the broken ones', async () => {
      copyFileSync(DICTIONARY_FIXTURE, paths.source);
      // As a download cut off mid-line would leave it.
      appendFileSync(paths.source, '\n\n{"pos": "noun", "head_templates": [{"name"');
      expect(await buildIndex(paths)).toEqual({ entries: fixtureLines, unreadableLines: 1 });
    });
  });

  describe('after a build that was cut off', () => {
    test('starts over', async () => {
      copyFileSync(DICTIONARY_FIXTURE, paths.source);
      const cutOff = new DatabaseSync(`${paths.index}.partial`);
      cutOff.exec('CREATE TABLE entries (id INTEGER PRIMARY KEY)');
      cutOff.close();
      expect(await buildIndex(paths)).toEqual({ entries: fixtureLines, unreadableLines: 0 });
    });
  });

  describe('when the build fails', () => {
    test('leaves the last index as it was', async () => {
      writeFileSync(paths.index, 'the last index');
      // A folder can't be read as a file.
      mkdirSync(paths.source);
      await expect(buildIndex(paths)).rejects.toThrow('EISDIR');
      expect(readFileSync(paths.index, 'utf8')).toBe('the last index');
    });
  });

  describe('without a dictionary file', () => {
    test('says where it looked', async () => {
      await expect(buildIndex(paths)).rejects.toThrow(`No dictionary at ${paths.source}`);
    });
  });
});
