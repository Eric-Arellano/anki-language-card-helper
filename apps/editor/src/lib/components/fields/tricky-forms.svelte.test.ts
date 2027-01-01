// @vitest-environment jsdom
// Svelte compiles runes for the server under Node, where nothing reacts.

import type { OptionalCardType } from '@anki-hebrew/anki/card-types.ts';
import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { type CardDraft, copyDraft, emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import type { NounInputs } from '@anki-hebrew/card/parts-of-speech/noun.ts';
import { blankTrickyForm } from '@anki-hebrew/card/tricky-forms.ts';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { HeldCards } from '#lib/api/anki/notes.ts';
import { TYPING_PAUSE_MS } from '#lib/typing-pause.ts';
import { createTrickyForms, type Place } from './tricky-forms.svelte.ts';

const goodTables = { prompt: 'good tables', answer: 'שֻׁלְחָנוֹת טוֹבִים', images: [] };
const TABLES = 'שֻׁלְחָנוֹת';
const FATHERS = 'אָבוֹת';
const GOOD_FATHERS = 'אָבוֹת טוֹבִים';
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

function unchecked(card: string, place?: Place) {
  return { card, isChecked: false, place };
}

function checked(card: string, place: Place) {
  return { card, isChecked: true, place };
}

function withoutCheckbox(place: Place) {
  return { card: undefined, isChecked: undefined, place };
}

let stop: () => void = () => {};

function start(
  from: CardDraft,
  {
    inAnki,
    cardsInAnki,
    foundNotes,
  }: {
    inAnki?: CardDraft;
    // `undefined` until Anki answers.
    cardsInAnki?: HeldCards;
    // What a search of the deck finds.
    foundNotes?: () => number[];
  } = {},
) {
  const draft = $state(from);
  let held = $state.raw(inAnki);
  let heldCards = $state.raw(cardsInAnki);
  let chosen: Partial<Record<OptionalCardType, boolean>> = $state.raw({});
  const cardChoice = {
    isOn: (cardType: OptionalCardType) => chosen[cardType] ?? heldCards?.[cardType] ?? true,
    choose(cardType: OptionalCardType, on: boolean) {
      chosen = { ...chosen, [cardType]: on };
    },
  };
  const { anki, calls } = fakeAnki({ findNotes: foundNotes ?? (() => []) });
  let trickyForms: ReturnType<typeof createTrickyForms> | undefined;
  stop = $effect.root(() => {
    trickyForms = createTrickyForms({
      draft,
      held: () => held,
      heldCards: () => heldCards,
      cardChoice,
      anki,
    });
  });
  flushSync();
  if (trickyForms === undefined) throw new Error('The effect never ran');
  const state = trickyForms;
  function check(card: string, isChecked: boolean) {
    const checkbox = state.shown.find((each) => each.checkbox?.card.answer === card)?.checkbox;
    if (checkbox === undefined) throw new Error(`No checkbox for ${card}`);
    checkbox.check(isChecked);
  }
  return {
    draft,
    calls,
    state,
    cardChoice,
    check: (card: string) => check(card, true),
    uncheck: (card: string) => check(card, false),
    save(cards?: HeldCards) {
      held = copyDraft(draft);
      heldCards = cards;
      chosen = {};
    },
    /** The card each checkbox is for, if there is one, and which place its fields are in, if they show. */
    shown: () =>
      state.shown.map(({ checkbox, place }) => ({
        card: checkbox?.card.answer,
        isChecked: checkbox?.isChecked,
        place,
      })),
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
      expect(shown()).toEqual([unchecked(goodTables.answer)]);
      check(goodTables.answer);
      expect(draft.trickyForms[0]).toEqual(goodTables);
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
      uncheck(goodTables.answer);
      expect(draft.trickyForms[0]).toEqual(blankTrickyForm());
      expect(shown()).toEqual([unchecked(goodTables.answer)]);
    });

    test('stays checked while the learner rewrites its Hebrew', () => {
      const { draft, shown, check } = start(table());
      check(goodTables.answer);
      draft.trickyForms[0].answer = '';
      draft.trickyForms[0].prompt = '';
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
    });

    test('keeps its checkbox once the word no longer has the form', () => {
      const { draft, state, shown, check, uncheck } = start(table());
      check(goodTables.answer);
      draft.inputs.noun.plural = '';
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
      expect(state.shown[0]?.explained).toBeUndefined();
      uncheck(goodTables.answer);
      expect(shown()).toEqual([]);
    });

    test('starts checked in a word restored with its card', () => {
      const { shown } = start({ ...table(), trickyForms: [goodTables, blankTrickyForm()] });
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
    });

    test('turns its card on, where Anki kept one whose fields were emptied', () => {
      const { cardChoice, check, uncheck } = start(table(), {
        inAnki: table(),
        cardsInAnki: { 'Tricky form 1': false },
      });
      check(goodTables.answer);
      expect(cardChoice.isOn('Tricky form 1')).toBe(true);
      uncheck(goodTables.answer);
      expect(cardChoice.isOn('Tricky form 1')).toBe(false);
    });

    test('keeps its checkbox in Anki without the English, which made no card', () => {
      const { draft, shown, check, save } = start(table());
      check(goodTables.answer);
      draft.trickyForms[0].prompt = '';
      save({ Reading: true });
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
    });
  });

  describe('two offers', () => {
    test('keep their order, whichever is checked first', () => {
      const { shown, check } = start(father());
      check(MOTHERS);
      expect(shown()).toEqual([unchecked(GOOD_FATHERS), checked(MOTHERS, 0)]);
      check(GOOD_FATHERS);
      expect(shown()).toEqual([checked(GOOD_FATHERS, 1), checked(MOTHERS, 0)]);
    });

    describe('with room for only one', () => {
      test('show the first', () => {
        const other = { ...blankTrickyForm(), prompt: 'my father', answer: 'אָבִי' };
        const { shown } = start({ ...father(), trickyForms: [other, blankTrickyForm()] });
        expect(shown()).toEqual([unchecked(GOOD_FATHERS), withoutCheckbox(0)]);
      });
    });
  });

  describe('a form in Anki', () => {
    const inAnki: CardDraft = { ...table(), trickyForms: [goodTables, blankTrickyForm()] };

    const cardsInAnki: HeldCards = { 'Tricky form 1': true };

    test('has no checkbox until Anki says whether its card is on', () => {
      const { shown, state, save } = start(copyDraft(inAnki), { inAnki });
      expect(shown()).toEqual([withoutCheckbox(0)]);
      expect(state.shown[0]?.explained).toBeUndefined();
      save(cardsInAnki);
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
      expect(state.shown[0]?.explained?.form).toBe(TABLES);
    });

    test('hides its fields while its card is off, and isn’t offered again', () => {
      const { shown, check, cardChoice } = start(copyDraft(inAnki), {
        inAnki,
        cardsInAnki: { 'Tricky form 1': false },
      });
      expect(shown()).toEqual([unchecked(goodTables.answer)]);
      check(goodTables.answer);
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
      expect(cardChoice.isOn('Tricky form 1')).toBe(true);
    });

    test('takes back an edit when unchecked, and shows the fields again when checked', () => {
      const { draft, shown, check, uncheck, cardChoice } = start(copyDraft(inAnki), {
        inAnki,
        cardsInAnki,
      });
      draft.trickyForms[0].prompt = 'sturdy tables';
      uncheck(goodTables.answer);
      expect(draft.trickyForms[0]).toEqual(goodTables);
      expect(cardChoice.isOn('Tricky form 1')).toBe(false);
      expect(shown()).toEqual([unchecked(goodTables.answer)]);
      check(goodTables.answer);
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
    });

    test('shows though the restored draft emptied it', () => {
      const { shown } = start(table(), { inAnki, cardsInAnki });
      expect(shown()).toEqual([checked(goodTables.answer, 0)]);
    });

    test('shows the fields of a card that is off while the restored draft changes them', () => {
      const { shown, draft } = start(table(), { inAnki, cardsInAnki: { 'Tricky form 1': false } });
      expect(shown()).toEqual([unchecked(goodTables.answer, 0)]);
      Object.assign(draft.trickyForms[0], goodTables);
      expect(shown()).toEqual([unchecked(goodTables.answer)]);
    });

    test('keeps one of the two places while its card is off', () => {
      const { shown } = start(copyDraft({ ...father(), trickyForms: inAnki.trickyForms }), {
        inAnki: { ...father(), trickyForms: inAnki.trickyForms },
        cardsInAnki: { 'Tricky form 1': false },
      });
      expect(shown()).toEqual([unchecked(GOOD_FATHERS), unchecked(goodTables.answer)]);
    });

    describe('that the app doesn’t offer', () => {
      function startWith(prompt: string) {
        const other: CardDraft = {
          ...nounDraft('שולחן', 'שֻׁלְחָן', 'table', {}),
          trickyForms: [{ ...goodTables, prompt }, blankTrickyForm()],
        };
        return start(copyDraft(other), { inAnki: other, cardsInAnki });
      }

      test('has a checkbox without a reason, which names the card as Anki holds it', () => {
        const { draft, state } = startWith('good tables &amp; desks');
        draft.trickyForms[0].prompt = 'sturdy tables';
        const [only] = state.shown;
        expect(only?.explained).toBeUndefined();
        expect(only?.checkbox?.card).toEqual({
          prompt: 'good tables & desks',
          answer: goodTables.answer,
        });
      });
    });
  });

  describe('a form filled before the app could offer it', () => {
    test('keeps its fields, and no checkbox offers it again', () => {
      const withoutPlural = nounDraft('שולחן', 'שֻׁלְחָן', 'table', {});
      const { draft, shown } = start({
        ...withoutPlural,
        trickyForms: [goodTables, blankTrickyForm()],
      });
      expect(shown()).toEqual([withoutCheckbox(0)]);
      draft.inputs.noun.plural = TABLES;
      expect(shown()).toEqual([withoutCheckbox(0)]);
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
      expect(shown()).toEqual([unchecked('בָּתֵּי סֵפֶר')]);
    });

    test('offers a form when the search fails', async () => {
      const { shown } = start(school(), {
        foundNotes: () => {
          throw new Error('Anki is closed');
        },
      });
      await vi.advanceTimersByTimeAsync(TYPING_PAUSE_MS);
      expect(shown()).toEqual([unchecked('בָּתֵּי סֵפֶר')]);
    });
  });
});
