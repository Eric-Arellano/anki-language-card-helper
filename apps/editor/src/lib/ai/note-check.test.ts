import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { AiError, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import { askForNoteCheck } from './ask.ts';
import type { NoteCheck } from './check.ts';
import { createNoteCheck } from './note-check.svelte.ts';
import type { CheckRequest } from './note-text.ts';

// `ask.ts`'s own tests ask through the pass-through.
vi.mock('./ask.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./ask.ts')>()),
  askForNoteCheck: vi.fn(),
}));

const claude = vi.mocked(askForNoteCheck);

const kelev: CheckRequest = { partOfSpeech: 'noun', fields: fromAnkiFields(kelevNote().fields) };
const hound: CheckRequest = { ...kelev, fields: { ...kelev.fields, meanings: 'hound' } };

const noProblems: NoteCheck = { findings: [] };
const wrongGender: NoteCheck = { findings: [{ field: 'gender', problem: 'כלב is masculine.' }] };

/** A check of `note`, which a test changes as the learner's typing would. */
function checkOf(note: CheckRequest | undefined) {
  const editor = { note };
  const onclaudeoff = vi.fn();
  return { editor, onclaudeoff, check: createNoteCheck({ note: () => editor.note, onclaudeoff }) };
}

beforeEach(() => {
  claude.mockReset().mockResolvedValue(noProblems);
});

describe('createNoteCheck', () => {
  test("holds nothing until asked, then Claude's answer", async () => {
    claude.mockResolvedValue(wrongGender);
    const { check } = checkOf(kelev);
    expect(check.checking).toBeUndefined();
    expect(check.outdated).toBe(false);
    const asking = check.ask();
    expect(check.checking).toEqual({ kind: 'checking' });
    await asking;
    expect(check.checking).toEqual({ kind: 'checked', ...wrongGender });
    expect(claude).toHaveBeenCalledExactlyOnceWith(kelev, expect.any(AbortSignal));
  });

  test('asks nothing about a note without a part of speech', async () => {
    const { check } = checkOf(undefined);
    await check.ask();
    expect(claude).not.toHaveBeenCalled();
    expect(check.checking).toBeUndefined();
  });

  describe('asked again about the same note', () => {
    test('reuses the answer', async () => {
      const { editor, check } = checkOf(kelev);
      await check.ask();
      editor.note = structuredClone(kelev);
      await check.ask();
      expect(claude).toHaveBeenCalledOnce();
    });

    test('waits for the check still running', async () => {
      const { check } = checkOf(kelev);
      const first = check.ask();
      await check.ask();
      await first;
      expect(claude).toHaveBeenCalledOnce();
      expect(check.checking).toEqual({ kind: 'checked', findings: [] });
    });

    test('asks again after a failure', async () => {
      claude.mockRejectedValueOnce(new AiError('Claude declined to answer.'));
      const { check } = checkOf(kelev);
      await check.ask();
      expect(check.checking).toEqual({
        kind: 'failed',
        message: 'Claude declined to answer.',
        details: undefined,
      });
      await check.ask();
      expect(claude).toHaveBeenCalledTimes(2);
      expect(check.checking).toEqual({ kind: 'checked', findings: [] });
    });
  });

  describe('once the note changes', () => {
    test('is outdated until the change is undone', async () => {
      const { editor, check } = checkOf(kelev);
      await check.ask();
      expect(check.outdated).toBe(false);
      editor.note = hound;
      expect(check.outdated).toBe(true);
      expect(check.checking).toEqual({ kind: 'checked', findings: [] });
      editor.note = kelev;
      expect(check.outdated).toBe(false);
    });

    test('aborts the check still running when asked again, and ignores its answer', async () => {
      let answerFirst: (answer: NoteCheck) => void = () => {};
      claude.mockReturnValueOnce(
        new Promise((resolve) => {
          answerFirst = resolve;
        }),
      );
      const { editor, check } = checkOf(kelev);
      const first = check.ask();
      editor.note = hound;
      await check.ask();
      expect(claude.mock.calls.map(([, signal]) => signal?.aborted)).toEqual([true, false]);
      answerFirst(wrongGender);
      await first;
      expect(check.checking).toEqual({ kind: 'checked', findings: [] });
      expect(check.outdated).toBe(false);
    });
  });

  describe('abandoned', () => {
    test('aborts a check still running, and ignores its failure', async () => {
      claude.mockRejectedValue(new ClaudeOffError({ kind: 'spendLimit', limit: 'own' }));
      const { onclaudeoff, check } = checkOf(kelev);
      const asking = check.ask();
      check.abandon();
      expect(claude.mock.calls[0]?.[1]?.aborted).toBe(true);
      await asking;
      expect(check.checking).toBeUndefined();
      expect(onclaudeoff).not.toHaveBeenCalled();
    });

    test('keeps an answer already in, to reuse', async () => {
      const { check } = checkOf(kelev);
      await check.ask();
      check.abandon();
      await check.ask();
      expect(check.checking).toEqual({ kind: 'checked', findings: [] });
      expect(claude).toHaveBeenCalledOnce();
    });
  });

  test('says Claude is off once the spend limit is reached', async () => {
    claude.mockRejectedValue(new ClaudeOffError({ kind: 'spendLimit', limit: 'own' }));
    const { onclaudeoff, check } = checkOf(kelev);
    await check.ask();
    expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith({ kind: 'spendLimit', limit: 'own' });
  });
});
