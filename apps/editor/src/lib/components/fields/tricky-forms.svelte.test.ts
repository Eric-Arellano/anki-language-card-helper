// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { type CardDraft, copyDraft, emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import type { NounInputs } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import { blankTrickyForm, type TrickyFormOffer } from '@anki-hebrew/card/tricky-forms.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createTrickyForms } from './tricky-forms.svelte.ts';

const goodTables = { prompt: 'good tables', answer: 'שֻׁלְחָנוֹת טוֹבִים', images: [] };
const TABLES = 'שֻׁלְחָנוֹת';
const FATHERS = 'אָבוֹת';
const MOTHERS = 'אִמָּהוֹת';

function nounDraft(
  word: string,
  wordPointed: string,
  english: string,
  noun: Partial<NounInputs>,
): CardDraft {
  const draft = emptyCardDraft();
  Object.assign(draft.inputs, { partOfSpeech: 'noun', word, wordPointed, meanings: [{ english }] });
  Object.assign(draft.inputs.noun, { gender: 'm', ...noun });
  return draft;
}

function table(): CardDraft {
  return nounDraft('שולחן', 'שֻׁלְחָן', 'table', { plural: TABLES });
}

// Both plurals are irregular.
function father(): CardDraft {
  return nounDraft('אב', 'אָב', 'father', {
    plural: FATHERS,
    feminine: 'אֵם',
    femininePlural: MOTHERS,
  });
}

function school(): CardDraft {
  return nounDraft('בית ספר', 'בֵּית סֵפֶר', 'school', { plural: 'בָּתֵּי סֵפֶר' });
}

let stop: () => void = () => {};

function start(
  from: CardDraft,
  {
    inAnki,
    foundNotes,
  }: {
    inAnki?: CardDraft;
    // What a search of the deck finds.
    foundNotes?: () => number[];
  } = {},
) {
  const draft = $state(from);
  let held = $state.raw(inAnki);
  const { anki, calls } = fakeAnki({ findNotes: foundNotes ?? (() => []) });
  let trickyForms: ReturnType<typeof createTrickyForms> | undefined;
  stop = $effect.root(() => {
    trickyForms = createTrickyForms({ draft, held: () => held, anki });
  });
  flushSync();
  if (trickyForms === undefined) throw new Error('The effect never ran');
  const state = trickyForms;
  function offered(form: string): TrickyFormOffer {
    const offer = state.shown.find((each) => each.offer?.form === form)?.offer;
    if (offer === undefined) throw new Error(`No offer of ${form}`);
    return offer;
  }
  return {
    draft,
    calls,
    state,
    check: (form: string) => state.check(offered(form), true),
    uncheck: (form: string) => state.check(offered(form), false),
    save() {
      held = copyDraft(draft);
    },
    /** The form each checkbox offers, if there is one, and which place its fields are in, if they show. */
    shown: () => state.shown.map(({ offer, place }) => ({ offers: offer?.form, place })),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createTrickyForms', () => {
  describe('an offer', () => {
    test('fills the card when checked, and empties it when unchecked', () => {
      const { draft, shown, check, uncheck } = start(table());
      expect(shown()).toEqual([{ offers: TABLES, place: undefined }]);
      check(TABLES);
      expect(draft.trickyForms[0]).toEqual(goodTables);
      expect(shown()).toEqual([{ offers: TABLES, place: 0 }]);
      uncheck(TABLES);
      expect(draft.trickyForms[0]).toEqual(blankTrickyForm());
      expect(shown()).toEqual([{ offers: TABLES, place: undefined }]);
    });

    test('stays checked while the learner rewrites its Hebrew', () => {
      const { draft, shown, check } = start(table());
      check(TABLES);
      draft.trickyForms[0].answer = '';
      draft.trickyForms[0].prompt = '';
      expect(shown()).toEqual([{ offers: TABLES, place: 0 }]);
    });

    test('keeps its checkbox once the word no longer has the form', () => {
      const { draft, state, shown, check, uncheck } = start(table());
      check(TABLES);
      draft.inputs.noun.plural = '';
      expect(shown()).toEqual([{ offers: TABLES, place: 0 }]);
      expect(state.shown[0]?.isCurrent).toBe(false);
      uncheck(TABLES);
      expect(shown()).toEqual([]);
    });

    test('starts checked in a word restored with its card', () => {
      const { shown } = start({ ...table(), trickyForms: [goodTables, blankTrickyForm()] });
      expect(shown()).toEqual([{ offers: TABLES, place: 0 }]);
    });

    test('loses its checkbox once Anki has the card', () => {
      const { shown, check, save } = start(table());
      check(TABLES);
      save();
      expect(shown()).toEqual([{ offers: undefined, place: 0 }]);
    });

    test('keeps its checkbox in Anki without the English, which made no card', () => {
      const { draft, shown, check, save } = start(table());
      check(TABLES);
      draft.trickyForms[0].prompt = '';
      save();
      expect(shown()).toEqual([{ offers: TABLES, place: 0 }]);
    });
  });

  describe('two offers', () => {
    test('keep their order, whichever is checked first', () => {
      const { shown, check } = start(father());
      check(MOTHERS);
      expect(shown()).toEqual([
        { offers: FATHERS, place: undefined },
        { offers: MOTHERS, place: 0 },
      ]);
      check(FATHERS);
      expect(shown()).toEqual([
        { offers: FATHERS, place: 1 },
        { offers: MOTHERS, place: 0 },
      ]);
    });

    test('leave no place to write another form', () => {
      expect(start(father()).state.canWriteOwn).toBe(false);
    });

    describe('with room for only one', () => {
      test('show the first', () => {
        const other = { ...blankTrickyForm(), prompt: 'my father', answer: 'אָבִי' };
        const { shown } = start({ ...father(), trickyForms: [other, blankTrickyForm()] });
        expect(shown()).toEqual([
          { offers: FATHERS, place: undefined },
          { offers: undefined, place: 0 },
        ]);
      });
    });
  });

  describe('a form in Anki', () => {
    const inAnki: CardDraft = { ...table(), trickyForms: [goodTables, blankTrickyForm()] };

    test('shows its fields with no checkbox', () => {
      const { shown } = start(copyDraft(inAnki), { inAnki });
      expect(shown()).toEqual([{ offers: undefined, place: 0 }]);
    });

    test('shows though the restored draft emptied it', () => {
      const { shown } = start(table(), { inAnki });
      expect(shown()).toEqual([{ offers: undefined, place: 0 }]);
    });
  });

  describe('a form written by hand', () => {
    test('takes the next place, until both are taken', async () => {
      const { state, shown } = start(nounDraft('כלב', 'כֶּלֶב', 'dog', {}));
      expect(shown()).toEqual([]);
      state.writeOwn();
      expect(shown()).toEqual([{ offers: undefined, place: 0 }]);
      expect(state.canWriteOwn).toBe(true);
      state.writeOwn();
      expect(shown()).toEqual([
        { offers: undefined, place: 0 },
        { offers: undefined, place: 1 },
      ]);
      expect(state.canWriteOwn).toBe(false);
    });

    test('replaces an offer of the same form', () => {
      const { draft, state, shown } = start(table());
      state.writeOwn();
      draft.trickyForms[0].answer = TABLES;
      expect(shown()).toEqual([{ offers: undefined, place: 0 }]);
    });
  });

  describe('for a compound', () => {
    test('offers nothing once the deck has its first word', async () => {
      const { shown, calls } = start(school(), { foundNotes: () => [noteInfo('כלב').noteId] });
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(calls).toEqual([
        { action: 'findNotes', params: { query: '"note:Hebrew" "Word:בית"' } },
      ]);
      expect(shown()).toEqual([]);
    });

    test('waits for Anki, then offers a form when the deck lacks the first word', async () => {
      const { shown } = start(school());
      expect(shown()).toEqual([]);
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(shown()).toEqual([{ offers: 'בָּתֵּי סֵפֶר', place: undefined }]);
    });

    test('offers a form when the search fails', async () => {
      const { shown } = start(school(), {
        foundNotes: () => {
          throw new Error('Anki is closed');
        },
      });
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(shown()).toEqual([{ offers: 'בָּתֵּי סֵפֶר', place: undefined }]);
    });
  });
});
