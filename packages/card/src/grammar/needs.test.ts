import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { NO_CHOICES, prefillBlanks, prefillDraft } from '../entry/prefill.ts';
import { type CardInputsDraft, emptyInputsDraft } from '../inputs.ts';
import { formsToChoose, grammarNeeds, unansweredForms } from './needs.ts';

const kanaf = realEntry('כנף', 'noun');
const chika = realEntry('חיכה', 'verb');

function picked(entry: DictionaryEntry) {
  return prefillDraft(emptyInputsDraft(), entry);
}

/** What a pick for `held`, a word that Anki holds, leaves. */
function pickedFor(held: CardInputsDraft, entry: DictionaryEntry) {
  const { draft, choices } = prefillBlanks(held, entry);
  return grammarNeeds(draft, choices);
}

describe('grammarNeeds', () => {
  test.each([
    ['a noun', realEntry('ספר', 'noun')],
    ['a verb', chika],
    ['a noun with two plurals, which the form asks about by itself', kanaf],
    ['a verb with two infinitives, which the word asks about', realEntry('אמר', 'verb')],
  ])('has none for %s', (_, entry) => {
    const { draft, choices } = picked(entry);
    expect(grammarNeeds(draft, choices)).toEqual([]);
  });

  test('has what is missing without a part of speech or a binyan', () => {
    expect(grammarNeeds(emptyInputsDraft(), NO_CHOICES)).toEqual(['missing']);
    const { draft } = picked(chika);
    const withoutBinyan = { ...draft, verb: { ...draft.verb, binyan: undefined } };
    expect(grammarNeeds(withoutBinyan, NO_CHOICES)).toEqual(['missing']);
  });

  test('has a missing infinitive that Wiktionary offers no choice of', () => {
    const { draft, choices } = picked({ ...chika, verb: { ...chika.verb, infinitives: [] } });
    expect(grammarNeeds(draft, choices)).toEqual(['missing']);
  });

  test('has letters that differ, in the word or in a verb’s past', () => {
    const { draft } = picked(chika);
    expect(grammarNeeds({ ...draft, word: 'לדבר' }, NO_CHOICES)).toEqual(['misspelled']);
    const verb = { ...draft.verb, pastUnpointed: 'דיבר' };
    expect(grammarNeeds({ ...draft, verb }, NO_CHOICES)).toEqual(['misspelled']);
    expect(grammarNeeds({ ...draft, verb: { ...verb, binyan: "pu'al" } }, NO_CHOICES)).toEqual([]);
  });

  describe('for a word that Anki holds', () => {
    const { draft: held } = picked(kanaf);

    test('has none where it holds what Wiktionary lists', () => {
      const noun = { ...held.noun, plural: 'כְּנָפַיִם' };
      expect(pickedFor({ ...held, noun }, kanaf)).toEqual([]);
    });

    test.each([
      ['a gender', { noun: { ...held.noun, gender: 'm' as const } }],
      ['a plural', { noun: { ...held.noun, plural: 'כָּנָף' } }],
      ['a root', { root: 'ד־ב־ר' }],
    ])('has %s that Wiktionary gives differently', (_, change) => {
      expect(pickedFor({ ...held, ...change }, kanaf)).toEqual(['differs']);
    });
  });
});

describe('unansweredForms', () => {
  const { draft, choices } = picked(kanaf);

  function unanswered(plural: string, declinedForms: readonly 'plural'[] = []) {
    const inputs = { ...draft, noun: { ...draft.noun, plural } };
    return unansweredForms(inputs, { choices, declinedForms }).map(({ key }) => key);
  }

  test('has a form with several, until the learner chooses, types or declines one', () => {
    expect(unanswered(' ')).toEqual(['plural']);
    expect(unanswered('כְּנָפַיִם')).toEqual([]);
    expect(unanswered('כָּנָף')).toEqual([]);
    expect(unanswered('', ['plural'])).toEqual([]);
  });

  test('has none for a noun that Wiktionary lists no plural of', () => {
    const barber = picked(realEntry('ספר', 'noun', 'סַפָּר'));
    expect(unansweredForms(barber.draft, { ...barber, declinedForms: [] })).toEqual([]);
  });
});

describe('formsToChoose', () => {
  const { draft, choices } = picked(kanaf);

  function asked(plural: string) {
    const noun = { ...draft.noun, plural };
    return formsToChoose({ ...draft, noun }, choices).map(({ name, offered }) => ({
      several: name.several,
      offered,
    }));
  }
  const plurals = [{ several: 'plurals', offered: ['כְּנָפוֹת', 'כְּנָפַיִם'] }];

  test('asks about a form with several, and still does once one is chosen', () => {
    expect(asked('')).toEqual(plurals);
    expect(asked('כְּנָפַיִם')).toEqual(plurals);
  });

  test('stops once the learner typed something else', () => {
    expect(asked('כָּנָף')).toEqual([]);
  });

  test('asks about a noun’s roots', () => {
    const ramkol = picked(realEntry('רמקול', 'noun'));
    const [root] = formsToChoose(ramkol.draft, ramkol.choices);
    expect(root?.offered).toEqual(['ק־ו־ל', 'ר־ו־ם']);
    expect(root?.filledWith('ק־ו־ל')).toEqual({ ...ramkol.draft, root: 'ק־ו־ל' });
  });

  test.each([
    ['a verb', realEntry('חדר', 'verb'), 'יַחְדֹּר', 'verb', 'future'],
    ['an adjective', realEntry('ישראלי', 'adjective'), 'יִשְׂרְאֵלִים', 'adjective', 'masculinePlural'],
  ] as const)('fills in the one chosen for %s', (_, entry, chosen, partOfSpeech, form) => {
    const { draft, choices } = picked(entry);
    const [first] = formsToChoose(draft, choices);
    expect(first?.filledWith(chosen)).toEqual({
      ...draft,
      [partOfSpeech]: { ...draft[partOfSpeech], [form]: chosen },
    });
  });
});
