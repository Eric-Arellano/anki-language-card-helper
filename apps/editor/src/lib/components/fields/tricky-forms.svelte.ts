// A word's tricky forms: which of them the app offers a card for, which the learner checked, and which
// of the note type's two places each one fills.
//
// Checking an offer fills a place, and unchecking empties it again. Once Anki has the card, there is no
// checkbox, since emptying the fields wouldn't remove the card.

import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { TRICKY_FORM_FIELDS } from '@anki-hebrew/anki/note-type.ts';
import { trickyFormOffers } from '@anki-hebrew/card/checks/tricky-form-offers.ts';
import type { CardDraft } from '@anki-hebrew/card/draft.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import {
  blankTrickyForm,
  isBlankTrickyForm,
  makesCard,
  type TrickyFormOffer,
  takesTrickyForms,
} from '@anki-hebrew/card/tricky-forms.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import {
  includesPointedText,
  isSamePointedText,
} from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { tick, untrack } from 'svelte';
import { deckHasWord } from '#lib/anki/existing-notes.ts';
import { inputId } from '#lib/input-ids.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';

export type TrickyFormsState = ReturnType<typeof createTrickyForms>;

const PLACES = [0, 1] as const;

/** Which of the draft's two tricky forms. */
export type Place = (typeof PLACES)[number];

/**
 * What fills a place, or `undefined` while it is free. It stays while the learner empties or rewrites
 * the fields, so they never go away under the cursor.
 */
type Use =
  | { kind: 'offer'; offer: TrickyFormOffer }
  // Opened blank here.
  | { kind: 'byHand' }
  // Already filled as the editor opened, with a form that the app doesn't offer.
  | { kind: 'filledBefore' };

/** One tricky form, as the section shows it: an offer's checkbox, the fields of its card, or both. */
export type ShownTrickyForm = {
  key: string;
  /** What its checkbox offers, or `undefined` for one with no checkbox. */
  offer: TrickyFormOffer | undefined;
  /** Whether the word still has the form offered, which a change to its grammar can undo. */
  isCurrent: boolean;
  /** Where its fields are, or `undefined` until the learner checks the box. */
  place: Place | undefined;
  /** Whether the learner opened it blank, and so has both sides to write. */
  isByHand: boolean;
};

/** The tricky forms of `draft`, which must be a state proxy, since checking an offer writes there. */
export function createTrickyForms({
  draft,
  held,
  anki,
}: {
  draft: CardDraft;
  // The word as Anki holds it.
  held: () => Held<CardDraft>;
  anki: AnkiReadClient;
}) {
  const offers = $derived(trickyFormOffers(draft.inputs));
  let uses: readonly [Use | undefined, Use | undefined] = $state.raw(
    untrack(() => [useAtStart(0), useAtStart(1)]),
  );

  // A form that Anki holds shows even where the restored draft emptied it, so the learner sees what a
  // save would remove.
  function useAtStart(place: Place): Use | undefined {
    const filled = [draft, held()]
      .flatMap((each) => each?.trickyForms[place] ?? [])
      .filter((trickyForm) => !isBlankTrickyForm(trickyForm));
    if (filled.length === 0) return undefined;
    const offer = offers.find(({ form }) =>
      filled.some(({ answer }) => includesPointedText(answer, form)),
    );
    return offer === undefined ? { kind: 'filledBefore' } : { kind: 'offer', offer };
  }

  function use(place: Place, next: Use | undefined) {
    uses = place === 0 ? [next, uses[1]] : [uses[0], next];
  }

  function placeOf(offer: TrickyFormOffer): Place | undefined {
    return PLACES.find((place) => {
      const filledBy = uses[place];
      return filledBy?.kind === 'offer' && isSamePointedText(filledBy.offer.form, offer.form);
    });
  }

  function hasCard(place: Place): boolean {
    const inAnki = held()?.trickyForms[place];
    return inAnki !== undefined && makesCard(inAnki);
  }

  const freePlaces = $derived(PLACES.filter((place) => uses[place] === undefined));

  // The plural of בית ספר is that of בית, so a learner who has בית knows it. The offer waits for Anki's
  // answer, and shows if Anki gives none.
  const firstOfSeveralWords = $derived.by(() => {
    const words = toLookupKey(hebrewWord(draft.inputs)).split(' ');
    return words.length > 1 ? words[0] : undefined;
  });
  const search = searchAfterTyping(
    () => (offers.length === 0 ? undefined : firstOfSeveralWords),
    async (word) => ({ word, isInDeck: await deckHasWord(anki, word).catch(() => false) }),
  );
  let answer: { word: string; isInDeck: boolean } | undefined = $state.raw();
  $effect(() => {
    let superseded = false;
    search.current?.then((found) => {
      if (!superseded && found !== undefined) answer = found;
    });
    return () => {
      superseded = true;
    };
  });
  const isLearnedFromFirstWord = $derived(
    firstOfSeveralWords !== undefined && (answer?.word !== firstOfSeveralWords || answer.isInDeck),
  );

  // Those that no place holds, whether from the offer or typed by hand.
  const unchecked = $derived(
    isLearnedFromFirstWord
      ? []
      : offers
          .filter(
            (offer) =>
              placeOf(offer) === undefined &&
              !draft.trickyForms.some((each) => includesPointedText(each.answer, offer.form)),
          )
          .slice(0, freePlaces.length),
  );

  function inPlace(place: Place, filledBy: Use, isCurrent: boolean): ShownTrickyForm {
    return {
      key: filledBy.kind === 'offer' ? filledBy.offer.form : `place ${place}`,
      offer: filledBy.kind === 'offer' && !hasCard(place) ? filledBy.offer : undefined,
      isCurrent,
      place,
      isByHand: filledBy.kind === 'byHand',
    };
  }

  // In the order of the offers, so that checking one moves nothing.
  const shown = $derived.by((): ShownTrickyForm[] => {
    if (!takesTrickyForms(draft.inputs.partOfSpeech)) return [];
    const offered = offers.flatMap((offer) => {
      const place = placeOf(offer);
      const filledBy = place === undefined ? undefined : uses[place];
      if (place !== undefined && filledBy !== undefined) return [inPlace(place, filledBy, true)];
      if (!unchecked.includes(offer)) return [];
      return [{ key: offer.form, offer, isCurrent: true, place: undefined, isByHand: false }];
    });
    const rest = PLACES.flatMap((place) => {
      const filledBy = uses[place];
      if (filledBy === undefined || offered.some((each) => each.place === place)) return [];
      return [inPlace(place, filledBy, false)];
    });
    return [...offered, ...rest];
  });

  return {
    /** The word's tricky forms, or none for most words. */
    get shown(): readonly ShownTrickyForm[] {
      return shown;
    },

    /** Fills a place with `offer`'s card, or empties the one it fills. */
    check(offer: TrickyFormOffer, isChecked: boolean): void {
      if (isChecked) {
        const [place] = freePlaces;
        if (place === undefined) return;
        const { prompt, answer } = offer;
        draft.trickyForms[place] = { ...blankTrickyForm(), prompt, answer };
        use(place, { kind: 'offer', offer });
        return;
      }
      const place = placeOf(offer);
      if (place === undefined) return;
      draft.trickyForms[place] = blankTrickyForm();
      use(place, undefined);
    },

    /** How many places the learner has filled, or opened to fill. */
    get count(): number {
      return PLACES.length - freePlaces.length;
    },

    /** Whether there is a place to fill by hand, beside those that the offers may need. */
    get canWriteOwn(): boolean {
      return takesTrickyForms(draft.inputs.partOfSpeech) && freePlaces.length > unchecked.length;
    },

    /** Opens a blank tricky form for the learner to write, and moves to it. */
    async writeOwn(): Promise<void> {
      const [place] = freePlaces;
      if (place === undefined) return;
      use(place, { kind: 'byHand' });
      await tick();
      document.getElementById(inputId(TRICKY_FORM_FIELDS[place].prompt))?.focus();
    },
  };
}
