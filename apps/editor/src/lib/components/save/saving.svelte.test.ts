// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { draftFromNote } from '@anki-hebrew/card/from-note.ts';
import { noteToSave } from '@anki-hebrew/card/to-note.ts';
import { AiError } from '@anki-hebrew/claude/client.ts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { askForNoteCheck } from '#lib/ai/ask.ts';
import { createNoteCheck } from '#lib/ai/note-check.svelte.ts';
import { addNote, type LoadedNote, saveNote } from '#lib/api/anki.ts';
import { AddonError } from '#lib/api/http.ts';
import { APP_BUG_MESSAGE } from '#lib/problem.ts';
import { kelevNote } from '#tests/real-notes.ts';
import { createSaving, type WordToSave } from './saving.svelte.ts';

vi.mock('#lib/ai/ask.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/ai/ask.ts')>()),
  askForNoteCheck: vi.fn(),
}));
vi.mock('#lib/api/anki.ts', () => ({ addNote: vi.fn(), saveNote: vi.fn(), storeMedia: vi.fn() }));

const claude = vi.mocked(askForNoteCheck);
const adding = vi.mocked(addNote);
const updating = vi.mocked(saveNote);

const kelev = kelevNote();
const wrongGender = { findings: [{ field: 'gender' as const, problem: 'כלב is masculine.' }] };

function kelevMeaning(english: string): WordToSave {
  const { unoffered: _, ...draft } = draftFromNote({ ...kelev.fields, Meanings: english });
  return { draft, ...noteToSave(draft, kelev.fields) };
}

/** The saving of כלב, new or as `held`, whose meaning a test retypes as the learner would. */
function savingOf({ held }: { held?: LoadedNote } = {}) {
  let word = $state.raw(kelevMeaning('hound'));
  let heldNote = $state.raw(held);
  let blocked = $state(false);
  const onsaved = vi.fn((note: LoadedNote, _: CardDraft) => {
    heldNote = note;
  });
  const onloadagain = vi.fn(async () => {});
  const saving = createSaving({
    word: () => word,
    heldNote: () => heldNote,
    cardTypesToSuspend: () => ['Listening'],
    isBlocked: () => blocked,
    check: createNoteCheck({
      note: () => ({ partOfSpeech: 'noun', fields: fromAnkiFields(word.fieldsWith(new Map())) }),
      onclaudeoff: () => {},
    }),
    onsaved,
    onloadagain,
  });
  return {
    saving,
    onsaved,
    onloadagain,
    retype(english: string) {
      word = kelevMeaning(english);
    },
    block() {
      blocked = true;
    },
    word: () => word,
  };
}

beforeEach(() => {
  claude.mockReset().mockResolvedValue({ findings: [] });
  adding.mockReset().mockImplementation(async (fields) => ({ ...kelev, fields }));
  updating.mockReset().mockImplementation(async (held, fields) => ({
    ...held,
    fields: { ...held.fields, ...fields },
  }));
});

describe('createSaving', () => {
  test('adds a new word once reviewed, then saves only what changed since', async () => {
    const { saving, onsaved, retype, word } = savingOf();
    const added = word();
    saving.review({ withClaude: false });
    expect(saving.status).toEqual({ kind: 'reviewing', withClaude: false });
    expect(adding).not.toHaveBeenCalled();
    await saving.confirm();
    expect(saving.status).toEqual({ kind: 'added' });
    const fields = added.fieldsWith(new Map());
    expect(adding).toHaveBeenCalledExactlyOnceWith(fields, {
      allowDuplicate: false,
      cardTypesToSuspend: ['Listening'],
    });
    expect(onsaved).toHaveBeenCalledExactlyOnceWith({ ...kelev, fields }, added.draft);

    retype('dog');
    saving.review({ withClaude: false });
    await saving.confirm();
    expect(saving.status).toEqual({ kind: 'saved' });
    expect(adding).toHaveBeenCalledOnce();
    expect(updating).toHaveBeenCalledExactlyOnceWith(
      { ...kelev, fields },
      { Meanings: 'dog' },
      { cardTypesToSuspend: ['Listening'] },
    );
  });

  test('neither reviews nor sends while blocked', async () => {
    const { saving, block } = savingOf();
    block();
    expect(saving.canReview).toBe(false);
    saving.review({ withClaude: true });
    await saving.confirm();
    expect(saving.status).toEqual({ kind: 'idle' });
    expect(claude).not.toHaveBeenCalled();
    expect(adding).not.toHaveBeenCalled();
  });

  describe('when Anki refuses', () => {
    test('says a word is a duplicate, and adds it only when told to', async () => {
      const message = 'Your deck already has כלב.';
      adding.mockRejectedValueOnce(new AddonError({ message }, 409));
      const { saving, onsaved } = savingOf();
      await saving.confirm();
      expect(saving.status).toEqual({ kind: 'duplicate', message });
      expect(onsaved).not.toHaveBeenCalled();

      await saving.addAnyway();
      expect(saving.status).toEqual({ kind: 'added' });
      expect(adding.mock.calls.map(([, { allowDuplicate }]) => allowDuplicate)).toEqual([
        false,
        true,
      ]);
    });

    test('says a word changed in Anki, and loads it again', async () => {
      const message = 'This word changed in Anki.';
      updating.mockRejectedValue(new AddonError({ message }, 409));
      const { saving, onsaved, onloadagain } = savingOf({ held: kelev });
      await saving.confirm();
      expect(saving.status).toEqual({ kind: 'stale', message });
      expect(onsaved).not.toHaveBeenCalled();

      onloadagain.mockRejectedValueOnce(new Error('Oops'));
      await saving.loadAgain();
      expect(saving.status).toEqual({
        kind: 'failed',
        lead: "The card helper couldn't load this word again.",
        problem: { message: APP_BUG_MESSAGE, details: 'Error: Oops' },
      });
    });
  });

  test.each([
    ['an add', undefined, "Anki couldn't add this word."],
    ['a save', kelev, "Anki couldn't save your changes."],
  ])('says that %s failed, and lets the learner try again', async (_, held, lead) => {
    adding.mockRejectedValue(new Error('Oops'));
    updating.mockRejectedValue(new Error('Oops'));
    const { saving, onsaved } = savingOf({ held });
    await saving.confirm();
    expect(saving.status).toEqual({
      kind: 'failed',
      lead,
      problem: { message: APP_BUG_MESSAGE, details: 'Error: Oops' },
    });
    expect(onsaved).not.toHaveBeenCalled();
    expect(saving.canReview).toBe(true);
  });

  test('reports the draft it sent, not an edit made while Anki saves', async () => {
    const answer = Promise.withResolvers<LoadedNote>();
    updating.mockReturnValue(answer.promise);
    const { saving, onsaved, retype, word } = savingOf({ held: kelev });
    const sent = word();
    const confirming = saving.confirm();
    expect(saving.status).toEqual({ kind: 'sending' });
    expect(saving.canReview).toBe(false);
    retype('puppy');
    saving.checkOnly();
    expect(saving.status).toEqual({ kind: 'sending' });
    answer.resolve(kelev);
    await confirming;
    expect(onsaved).toHaveBeenCalledExactlyOnceWith(kelev, sent.draft);
    expect(updating.mock.calls[0]?.[1]).toEqual({ Meanings: 'hound' });
  });

  describe('with a check', () => {
    test('waits for Claude to answer before it sends', async () => {
      const answer = Promise.withResolvers<{ findings: [] }>();
      claude.mockReturnValue(answer.promise);
      const { saving } = savingOf();
      saving.review({ withClaude: true });
      await saving.confirm();
      expect(adding).not.toHaveBeenCalled();
      answer.resolve({ findings: [] });
      await vi.waitFor(async () => {
        await saving.confirm();
        expect(saving.status).toEqual({ kind: 'added' });
      });
    });

    test('saves nothing when only checking, or once cancelled', async () => {
      const { saving } = savingOf({ held: kelev });
      saving.checkOnly();
      expect(saving.status).toEqual({ kind: 'checked' });
      saving.review({ withClaude: true });
      saving.cancel();
      expect(saving.status).toEqual({ kind: 'idle' });
      expect(updating).not.toHaveBeenCalled();
    });

    /** A review that Claude answered, and that the learner then outdated by fixing the word. */
    async function outdatedReview() {
      const editor = savingOf();
      editor.saving.review({ withClaude: true });
      await vi.waitFor(() => expect(claude).toHaveBeenCalledOnce());
      expect(editor.saving.reviewOutdated).toBe(false);
      editor.retype('dog');
      expect(editor.saving.reviewOutdated).toBe(true);
      return editor;
    }

    test('adds a fix without another look when Claude finds nothing', async () => {
      const { saving } = await outdatedReview();
      await saving.recheck({ thenConfirm: true });
      expect(claude).toHaveBeenCalledTimes(2);
      expect(saving.status).toEqual({ kind: 'added' });
    });

    test('holds a fix when only checking it', async () => {
      const { saving } = await outdatedReview();
      await saving.recheck({ thenConfirm: false });
      expect(saving.status).toEqual({ kind: 'reviewing', withClaude: true });
      expect(adding).not.toHaveBeenCalled();
    });

    test.each([
      ['finds more', () => claude.mockResolvedValue(wrongGender)],
      ['fails', () => claude.mockRejectedValue(new AiError('Claude declined to answer.'))],
    ])('holds a fix when the check %s', async (_, answer) => {
      const { saving } = await outdatedReview();
      answer();
      await saving.recheck({ thenConfirm: true });
      expect(saving.status).toEqual({ kind: 'reviewing', withClaude: true });
      expect(adding).not.toHaveBeenCalled();
    });

    test('adds a fix without asking Claude again when told to', async () => {
      const { saving } = await outdatedReview();
      await saving.confirmWithoutCheck();
      expect(saving.status).toEqual({ kind: 'added' });
      expect(claude).toHaveBeenCalledOnce();
    });
  });
});
