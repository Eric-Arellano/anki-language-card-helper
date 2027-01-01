// A word's tricky forms: which of them the app offers a card for, which the learner checked, and which
// of the note type's two places each one fills.
//
// Checking an offer fills a place, and unchecking empties it again. Once Anki has the card, the checkbox
// turns the card off and on instead, since emptying the fields wouldn't remove it.

import { TRICKY_FORM_CARD_TYPES } from '@anki-hebrew/anki/card-types.ts';
import type { AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { trickyFormOffers } from '@anki-hebrew/card/checks/tricky-form-offers.ts';
import { type CardDraft, isSameValue } from '@anki-hebrew/card/draft.ts';
import { hebrewWord } from '@anki-hebrew/card/inputs.ts';
import type { Held } from '@anki-hebrew/card/note/changed-from.ts';
import {
  blankTrickyForm,
  isBlankTrickyForm,
  makesCard,
  type TrickyForm,
  type TrickyFormOffer,
  type TrickyFormText,
  takesTrickyForms,
} from '@anki-hebrew/card/tricky-forms.ts';
import { toLookupKey } from '@anki-hebrew/hebrew/spelling/keys.ts';
import {
  includesPointedText,
  isSamePointedText,
} from '@anki-hebrew/hebrew/spelling/pointed-text.ts';
import { untrack } from 'svelte';
import { deckHasWord } from '#lib/anki/existing-notes.ts';
import type { HeldCards } from '#lib/api/anki/notes.ts';
import { searchAfterTyping } from '#lib/search-after-typing.svelte.ts';
import type { CardChoice } from '../save/card-choice.svelte.ts';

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
  // Already filled as the editor opened, with a form that the app doesn't offer.
  | { kind: 'filledBefore' };

/** Whether the learner studies a card, which `card` names. */
export type TrickyFormCheckbox = {
  card: TrickyFormText;
  isChecked: boolean;
  check: (isChecked: boolean) => void;
};

/** One tricky form, as the section shows it: a checkbox, the fields of its card, or both. */
export type ShownTrickyForm = {
  key: string;
  /** The offer whose reason shows, or `undefined` once a change to its grammar took the form away. */
  explained: TrickyFormOffer | undefined;
  checkbox: TrickyFormCheckbox | undefined;
  /** Where the fields that show are, or `undefined` while they are hidden. */
  place: Place | undefined;
  isInAnki: boolean;
};

/** The tricky forms of `draft`, which must be a state proxy, since checking an offer writes there. */
export function createTrickyForms({
  draft,
  held,
  heldCards,
  cardChoice,
  anki,
}: {
  draft: CardDraft;
  // The word as Anki holds it.
  held: () => Held<CardDraft>;
  // The cards Anki has for it, or `undefined` until Anki answers.
  heldCards: () => HeldCards | undefined;
  cardChoice: Pick<CardChoice, 'isOn' | 'choose'>;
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

  function heldWithCard(place: Place): TrickyForm | undefined {
    const inAnki = held()?.trickyForms[place];
    return inAnki !== undefined && makesCard(inAnki) ? inAnki : undefined;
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

  // Those that no place holds. A form written before the word had an offer of it counts too.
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

  function offerToCheck(offer: TrickyFormOffer): ShownTrickyForm {
    return {
      key: offer.form,
      explained: offer,
      checkbox: { card: offer, isChecked: false, check: () => fillPlace(offer) },
      place: undefined,
      isInAnki: false,
    };
  }

  function inPlace(place: Place, filledBy: Use, isCurrent: boolean): ShownTrickyForm {
    const offer = filledBy.kind === 'offer' ? filledBy.offer : undefined;
    const key = offer?.form ?? `place ${place}`;
    const explained = isCurrent ? offer : undefined;
    const inAnki = heldWithCard(place);
    if (inAnki === undefined) {
      const checkbox = offer && { card: offer, isChecked: true, check: () => emptyPlace(place) };
      return { key, explained, checkbox, place, isInAnki: false };
    }
    const cardType = TRICKY_FORM_CARD_TYPES[place];
    if (heldCards()?.[cardType] === undefined) {
      return { key, explained: undefined, checkbox: undefined, place, isInAnki: true };
    }
    const isOn = cardChoice.isOn(cardType);
    // A restored draft can hold an edit to a card that is off, which a save would write.
    const showsFields = isOn || !isSameValue(draft.trickyForms[place], inAnki);
    return {
      key,
      explained,
      checkbox: {
        card: {
          prompt: ankiFieldHtmlToText(inAnki.prompt),
          answer: ankiFieldHtmlToText(inAnki.answer),
        },
        isChecked: isOn,
        check: (on) => turnCard(place, inAnki, on),
      },
      place: showsFields ? place : undefined,
      isInAnki: true,
    };
  }

  function fillPlace(offer: TrickyFormOffer): void {
    const [place] = freePlaces;
    if (place === undefined) return;
    const { prompt, answer } = offer;
    draft.trickyForms[place] = { ...blankTrickyForm(), prompt, answer };
    use(place, { kind: 'offer', offer });
    // Anki keeps a card whose fields were emptied, which may be off.
    cardChoice.choose(TRICKY_FORM_CARD_TYPES[place], true);
  }

  function emptyPlace(place: Place): void {
    draft.trickyForms[place] = blankTrickyForm();
    use(place, undefined);
    const cardType = TRICKY_FORM_CARD_TYPES[place];
    cardChoice.choose(cardType, heldCards()?.[cardType] ?? true);
  }

  // Turning it off takes back any edit, so a save never changes what the learner can't see.
  function turnCard(place: Place, inAnki: TrickyForm, on: boolean): void {
    cardChoice.choose(TRICKY_FORM_CARD_TYPES[place], on);
    if (!on) draft.trickyForms[place] = { ...inAnki, images: [...inAnki.images] };
  }

  // In the order of the offers, so that checking one moves nothing.
  const shown = $derived.by((): ShownTrickyForm[] => {
    if (!takesTrickyForms(draft.inputs.partOfSpeech)) return [];
    const placesOffered = offers.map(placeOf);
    const offered = offers.flatMap((offer, index) => {
      const place = placesOffered[index];
      const filledBy = place === undefined ? undefined : uses[place];
      if (place !== undefined && filledBy !== undefined) return [inPlace(place, filledBy, true)];
      return unchecked.includes(offer) ? [offerToCheck(offer)] : [];
    });
    const rest = PLACES.flatMap((place) => {
      const filledBy = uses[place];
      if (filledBy === undefined || placesOffered.includes(place)) return [];
      return [inPlace(place, filledBy, false)];
    });
    return [...offered, ...rest];
  });

  return {
    /** The word's tricky forms, or none for most words. */
    get shown(): readonly ShownTrickyForm[] {
      return shown;
    },
  };
}
