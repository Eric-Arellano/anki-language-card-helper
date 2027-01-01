// @vitest-environment jsdom

import type { MeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import { type ClaudeAccess, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { realEntries, realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryEntry } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { AddonError } from '#lib/api/http.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addMeaningButton,
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  descriptions,
  editGrammar,
  englishMeanings,
  fillInputs,
  imagesWidget,
  input,
  meaningsList,
  offeredMeanings,
  pickEntry,
  removeMeaning,
  renderConnectedEditor,
  renderEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { meaningsRequests } from './testing/requests-made.ts';
import {
  foundInDictionary,
  heldReply,
  stubAddon,
  throwClaudeDeclined,
} from './testing/stub-addon.ts';

const amarEntry = realEntry('אמר', 'verb');
const yashavEntry = realEntry('ישב', 'verb');
const kelevEntry = realEntry('כלב', 'noun');

// As Claude split “to keep, guard” for לִשְׁמֹר when the reply in `tests/fixtures/claude/` was
// first captured, on 2026-11-26.
const lishmorSplit: MeaningSuggestions = {
  meanings: [
    { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
    {
      english: 'to guard, look after',
      preposition: 'על',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
    },
  ],
};

// As Claude overrode the preposition chosen, in a trial of the prompt.
const laazorOverridden: MeaningSuggestions = {
  meanings: [
    {
      english: 'to help',
      preposition: 'ל',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
      note: 'לעזור takes ל before the person helped (עוזר לו).',
    },
  ],
};

// What Claude skips stays as Wiktionary wrote it, so only part of the reply in
// `tests/fixtures/claude/meanings-amar.json`.
const amarSplit: MeaningSuggestions = {
  meanings: [
    { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
    { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
  ],
};

// Part of the reply in `tests/fixtures/claude/meanings-yashav.json`.
const yashavCombined: MeaningSuggestions = {
  meanings: [
    {
      english: 'to sit, sit down',
      preposition: 'none',
      fromDefinitionIndices: [0, 1],
      separately: [
        { definitionIndex: 0, english: 'to be sitting' },
        { definitionIndex: 1, english: 'to sit down' },
      ],
    },
  ],
};

// The reply in `tests/fixtures/claude/meanings-kelev.json`.
const kelevShortened: MeaningSuggestions = {
  meanings: [
    { english: 'dog', fromDefinitionIndices: [0] },
    { english: '(derogatory) scoundrel, bastard', fromDefinitionIndices: [1] },
  ],
};

function improveButton() {
  return screen.getByRole('button', { name: 'Improve with Claude' }) as HTMLButtonElement;
}

function queryImproveButton() {
  return screen.queryByRole('button', { name: 'Improve with Claude' });
}

function status() {
  return descriptions(improveButton()).at(-1);
}

/** Clicks the button, and waits for Claude's answer, which changes its label if Claude did it all. */
async function clickImprove() {
  await fireEvent.click(improveButton());
  await waitFor(() => expect(queryImproveButton()?.getAttribute('aria-busy')).not.toBe('true'));
}

function imageSearches() {
  return imagesWidget()
    .getAllByRole('link')
    .map((link) => link.textContent?.trim());
}

async function typeVerb(word: string, wordPointed: string, gloss: string) {
  await fillInputs({ word, wordPointed, gloss });
  await choosePartOfSpeech('Verb');
}

describe('CardEditor', () => {
  test('says that improving a verb’s meanings costs more than another word’s', async () => {
    await renderConnectedEditor();
    await fillInputs({ word: 'שמר', wordPointed: 'שָׁמַר', gloss: 'to keep' });
    await choosePartOfSpeech('Noun');
    expect(descriptions(improveButton())[0]).toBe('~$0.02');
    await choosePartOfSpeech('Verb');
    expect(descriptions(improveButton())[0]).toBe('~$0.03');
  });

  describe('improving a noun’s meanings', () => {
    test('asks with the picked entry’s definitions, and shortens them', async () => {
      await renderConnectedEditor({
        lookup: foundInDictionary(kelevEntry),
        improveMeanings: () => kelevShortened,
      });
      await pickEntry(kelevEntry);
      expect(improveButton().title).toBe(
        'Claude shortens Wiktionary’s wording, and suggests changes to yours. You choose what to keep.',
      );
      await clickImprove();
      expect(meaningsRequests()).toEqual([
        {
          partOfSpeech: 'noun',
          word: 'כלב',
          wordPointed: 'כֶּלֶב',
          meanings: [],
          dictionaryDefinitions: kelevEntry.definitions.map((english) => ({
            english,
            isCovered: false,
          })),
          dictionaryPrepositions: [],
        },
      ]);
      expect(queryImproveButton()).toBeNull();
      const done = screen.getByRole<HTMLButtonElement>('button', { name: '✓ Improved by Claude' });
      expect(done.disabled).toBe(true);
      expect(englishMeanings()).toEqual(['dog', '(derogatory) scoundrel, bastard']);
    });

    test('still offers a picked entry’s definition that a typed meaning covers', async () => {
      const [longDog, scoundrel] = kelevEntry.definitions;
      await renderConnectedEditor({
        lookup: foundInDictionary(kelevEntry),
        improveMeanings: () => ({
          meanings: [{ english: 'dog', fromRowIndex: 0, fromDefinitionIndices: [0] }],
        }),
      });
      await typeInto(input('English meaning'), 'dog');
      await pickEntry(kelevEntry);
      await clickImprove();
      expect(englishMeanings()).toEqual(['dog']);
      expect(offeredMeanings()).toEqual([longDog, scoundrel]);
    });
  });

  test('searches for pictures with Claude’s phrase, until the meaning is reworded', async () => {
    const [trouble] = realEntries('צרה', 'noun') as [DictionaryEntry, DictionaryEntry];
    await renderConnectedEditor({
      lookup: foundInDictionary(trouble),
      improveMeanings: () => ({
        meanings: [
          {
            english: 'trouble, misfortune',
            fromDefinitionIndices: [0],
            imageSearch: { phrase: 'car broken down on road', replacesEnglish: true },
          },
        ],
      }),
    });
    await pickEntry(trouble);
    await clickImprove();
    expect(imageSearches()).toEqual(['car broken down on road', 'צרה']);
    await typeInto(input('English meaning'), 'trouble');
    expect(imageSearches()).toEqual(['trouble', 'צרה']);
  });

  describe('improving a word opened from Anki', () => {
    const [longDog = '', scoundrel = ''] = kelevEntry.definitions;
    const row = { fromRowIndex: 0, fromDefinitionIndices: [] };

    test('asks with the only entry that fits, and offers what the card lacks', async () => {
      const lookup = foundInDictionary(kelevEntry, amarEntry);
      function improveMeanings(): MeaningSuggestions {
        return {
          meanings: [
            { english: 'dog', fromRowIndex: 0, fromDefinitionIndices: [0] },
            ...kelevShortened.meanings.slice(1),
          ],
        };
      }
      await renderConnectedEditor({ lookup, improveMeanings }, kelevNote());
      expect(improveButton().disabled).toBe(false);
      await clickImprove();
      expect(meaningsRequests()).toMatchObject([
        {
          meanings: [{ english: 'dog' }],
          dictionaryDefinitions: [longDog, scoundrel].map((english) => ({ english })),
        },
      ]);
      expect(englishMeanings()).toEqual(['dog']);
      expect(offeredMeanings()).toEqual(['(derogatory) scoundrel, bastard']);
      expect(screen.getByRole('button', { name: '✓ Claude suggested changes' })).toBeTruthy();
    });

    test('asks with no entry where several fit', async () => {
      const lookup = foundInDictionary(kelevEntry, { ...kelevEntry, id: -1 });
      await renderConnectedEditor({ lookup }, kelevNote());
      await clickImprove();
      expect(meaningsRequests()).toMatchObject([{ dictionaryDefinitions: [] }]);
    });

    test('asks with the entry the card’s English fits, even if reworded while Claude answers', async () => {
      const entries = realEntries('צרה', 'noun');
      const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
      await renderConnectedEditor(
        { lookup: foundInDictionary(...entries), improveMeanings },
        kelevNote({ Word: 'צרה', 'Word pointed': 'צָרָה', Meanings: 'co-wife' }),
      );
      await fireEvent.click(improveButton());
      await waitFor(() => expect(meaningsRequests()).toHaveLength(1));
      expect(meaningsRequests()).toMatchObject([
        { dictionaryDefinitions: [{ english: 'co-wife, rival-wife, vexer' }] },
      ]);
      await typeInto(input('English meaning'), 'second wife');
      send({ meanings: [{ english: 'co-wife, rival wife', fromDefinitionIndices: [0] }] });
      await waitFor(() => expect(offeredMeanings()).toEqual(['co-wife, rival wife']));
      expect(englishMeanings()).toEqual(['second wife']);
    });

    test('asks with no entry where the lookup failed', async () => {
      const lookup = new AddonError({ details: 'The add-on has no dictionary index.' }, 503);
      await renderConnectedEditor({ lookup }, kelevNote());
      await clickImprove();
      expect(meaningsRequests()).toMatchObject([{ dictionaryDefinitions: [] }]);
    });

    test('keeps a row the learner adds while Claude answers', async () => {
      const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry), improveMeanings },
        kelevNote(),
      );
      await fireEvent.click(improveButton());
      await waitFor(() => expect(meaningsRequests()).toHaveLength(1));
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      const added = input('English meaning 2');
      added.focus();
      send(kelevShortened);
      await waitFor(() => expect(queryImproveButton()).toBeNull());
      expect(englishMeanings()).toEqual(['dog', '']);
      expect(document.activeElement).toBe(added);
    });

    test('drops the answer once the niqqud is another word’s', async () => {
      const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
      await renderConnectedEditor(
        { lookup: foundInDictionary(kelevEntry), improveMeanings },
        kelevNote(),
      );
      await fireEvent.click(improveButton());
      await waitFor(() => expect(meaningsRequests()).toHaveLength(1));
      await editGrammar();
      await typeInto(input('Hebrew word, with niqqud'), 'כַּלָּב');
      send(kelevShortened);
      await waitFor(() => expect(status()).toMatch(/^You changed the word while Claude/));
      expect(offeredMeanings()).toEqual([]);
    });

    test('offers a new meaning without adding it, and marks it only as added once it is', async () => {
      function improveMeanings(): MeaningSuggestions {
        return {
          meanings: [
            { english: 'dog', ...row },
            { english: 'hound', fromDefinitionIndices: [] },
          ],
        };
      }
      await renderConnectedEditor({ improveMeanings }, kelevNote());
      await clickImprove();
      expect(englishMeanings()).toEqual(['dog']);
      expect(offeredMeanings()).toEqual(['hound']);
      expect(screen.getByText('Added by Claude')).toBeTruthy();

      await fireEvent.click(addMeaningButton('hound'));
      expect(englishMeanings()).toEqual(['dog', 'hound']);
      expect(screen.getByText('Added')).toBeTruthy();
      expect(screen.queryByText('Added by Claude')).toBeNull();
    });

    test('offers only “Restore” for the wording Anki holds, and then Claude’s again', async () => {
      function improveMeanings(): MeaningSuggestions {
        return { meanings: [{ english: 'dog', rewording: 'dog (animal)', ...row }] };
      }
      await renderConnectedEditor({ improveMeanings }, kelevNote());
      await clickImprove();
      await fireEvent.click(meaningsList().getByRole('button', { name: /^Use this/ }));
      expect(englishMeanings()).toEqual(['dog (animal)']);
      expect(meaningsList().getByText(wholeText('Was “dog” · Restore'))).toBeTruthy();
      expect(meaningsList().queryByRole('button', { name: /^Use this/ })).toBeNull();

      await fireEvent.click(meaningsList().getByRole('button', { name: /^Restore/ }));
      expect(englishMeanings()).toEqual(['dog']);
      expect(meaningsList().getByText(wholeText('Claude: “dog (animal)” · Use this'))).toBeTruthy();
    });

    test('says when Claude suggested nothing, until the learner edits a meaning', async () => {
      function improveMeanings(): MeaningSuggestions {
        return { meanings: [{ english: 'dog', ...row }] };
      }
      await renderConnectedEditor({ improveMeanings }, kelevNote());
      await clickImprove();
      const name = '✓ Claude suggested no changes';
      expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);

      await typeInto(input('English meaning'), 'hound');
      expect(improveButton().disabled).toBe(false);
      await typeInto(input('English meaning'), 'dog');
      expect(screen.getByRole('button', { name })).toBeTruthy();
    });

    test('says when Claude only suggested something, without Wiktionary’s wording to shorten', async () => {
      function improveMeanings(): MeaningSuggestions {
        return { meanings: [{ english: 'dog', rewording: 'dog (animal)', ...row }] };
      }
      await renderConnectedEditor({ improveMeanings }, kelevNote());
      expect(improveButton().title).toBe(
        'Claude suggests clearer wording for your meanings, and may add meanings. You choose what to keep.',
      );
      await clickImprove();
      expect(englishMeanings()).toEqual(['dog']);
      expect(screen.getByRole('button', { name: '✓ Claude suggested changes' })).toBeTruthy();
    });
  });

  describe('improving a verb’s meanings', () => {
    describe('with a definition Claude makes two meanings of', () => {
      async function improveAmar() {
        await renderConnectedEditor({
          lookup: foundInDictionary(amarEntry),
          improveMeanings: () => amarSplit,
        });
        await pickEntry(amarEntry);
        await typeInto(input('Infinitive, without niqqud'), 'לומר');
        for (const name of ['to intend', 'to mean']) {
          await removeMeaning(name);
        }
        await clickImprove();
      }

      test('puts both on the card in its place, and leaves the rest off it', async () => {
        await improveAmar();
        expect(offeredMeanings()).toEqual(['to intend', 'to mean']);
        expect(englishMeanings()).toEqual(['to say', 'to tell (someone)']);
        expect(chosenPreposition('to say')).toBe('אֶת');
        expect(chosenPreposition('to tell (someone)')).toBe('לְ־');
        expect(
          meaningsList().getAllByText(wholeText('Wiktionary: “to say, tell” · Use this')),
        ).toHaveLength(1);
        expect(
          meaningsList().getAllByText(wholeText('Split by Claude from “to say, tell”')),
        ).toHaveLength(1);

        await removeMeaning('to tell (someone)');
        expect(offeredMeanings()[0]).toBe('to tell (someone) לְ־');
      });

      test('swaps between the two wordings, keeping an edit to each', async () => {
        await improveAmar();
        await typeInto(input('English meaning'), 'to say aloud');
        const useThis = meaningsList().getByRole('button', { name: /^Use this/ });
        useThis.focus();
        await fireEvent.click(useThis);
        expect(englishMeanings()).toEqual(['to say, tell', 'to tell (someone)']);
        expect(chosenPreposition('to say, tell')).toBe('אֶת');
        expect(document.activeElement).toBe(useThis);
        expect(
          meaningsList().getByText(wholeText('Claude, with your edits: “to say aloud” · Use this')),
        ).toBeTruthy();

        await fireEvent.click(useThis);
        expect(englishMeanings()).toEqual(['to say aloud', 'to tell (someone)']);
        expect(
          meaningsList().getByText(wholeText('Wiktionary: “to say, tell” · Use this')),
        ).toBeTruthy();
      });

      test('goes with the rest once the entry is undone', async () => {
        await improveAmar();
        await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
        expect(offeredMeanings()).toEqual([]);
      });
    });

    describe('with a meaning that moves as Claude answers', () => {
      test('keeps the focus on it', async () => {
        // From the same reply as `amarSplit`.
        const meanings: MeaningSuggestions['meanings'] = [
          { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
          { english: 'to mean', preposition: 'את', fromDefinitionIndices: [2] },
        ];
        const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
        await renderConnectedEditor({ lookup: foundInDictionary(amarEntry), improveMeanings });
        await pickEntry(amarEntry);
        await fireEvent.click(improveButton());
        input('English meaning 2').focus();
        send({ meanings });
        await waitFor(() => expect(englishMeanings()).toEqual(['to say', 'to mean', 'to intend']));
        await waitFor(() => expect(document.activeElement).toBe(input('English meaning 3')));
      });
    });

    describe('with definitions Claude combines', () => {
      test('separates them and combines them again, keeping the focus on the way back', async () => {
        await renderConnectedEditor({
          lookup: foundInDictionary(yashavEntry),
          improveMeanings: () => yashavCombined,
        });
        await pickEntry(yashavEntry);
        await clickImprove();
        const settle = 'to settle, to establish a residence';
        await fireEvent.click(
          meaningsList().getByRole('button', { name: 'Move English meaning 2 up' }),
        );
        expect(englishMeanings()).toEqual([settle, 'to sit, sit down']);

        await fireEvent.click(meaningsList().getByRole('button', { name: 'Separate' }));
        expect(englishMeanings()).toEqual([settle, 'to be sitting', 'to sit down']);
        expect(
          meaningsList().getByText(
            wholeText('Claude combined these as “to sit, sit down” · Combine again'),
          ),
        ).toBeTruthy();
        const combineAgain = meaningsList().getByRole('button', { name: 'Combine again' });
        await waitFor(() => expect(document.activeElement).toBe(combineAgain));

        await fireEvent.click(combineAgain);
        expect(englishMeanings()).toEqual([settle, 'to sit, sit down']);
        await waitFor(() =>
          expect(document.activeElement).toBe(
            meaningsList().getByRole('button', { name: 'Separate' }),
          ),
        );
      });

      test('hides the way back while another meaning is between them', async () => {
        await renderConnectedEditor({
          lookup: foundInDictionary(yashavEntry),
          improveMeanings: () => yashavCombined,
        });
        await pickEntry(yashavEntry);
        await clickImprove();
        await fireEvent.click(meaningsList().getByRole('button', { name: 'Separate' }));
        const moveUp = meaningsList().getByRole('button', {
          name: 'Move English meaning 3 up',
        });
        moveUp.focus();
        await fireEvent.click(moveUp);
        expect(meaningsList().queryByRole('button', { name: 'Combine again' })).toBeNull();
        await waitFor(() => expect(document.activeElement).toBe(moveUp));

        await fireEvent.click(moveUp);
        expect(meaningsList().getByRole('button', { name: 'Combine again' })).toBeTruthy();
      });
    });

    describe('with a meaning the learner typed', () => {
      test('fills its preposition, and adds the other meaning', async () => {
        await renderConnectedEditor({ improveMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        const row = input('English meaning');
        expect(improveButton().title).toMatch(/fills in missing prepositions/);
        await fireEvent.click(improveButton());
        row.focus();
        await waitFor(() => expect(queryImproveButton()).toBeNull());
        expect(englishMeanings()).toEqual(['to keep, guard', 'to guard, look after']);
        expect(chosenPreposition('to keep, guard')).toBe('אֶת');
        expect(
          meaningsList().getByText(wholeText('Split by Claude from “to keep, guard”')),
        ).toBeTruthy();
        expect(document.activeElement).toBe(row);
        expect(input('English meaning')).toBe(row);
      });

      test('offers Claude’s wording under the learner’s, and swaps the two', async () => {
        const toKeep: MeaningSuggestions['meanings'][number] = {
          english: 'to keep, guard',
          preposition: 'את',
          rewording: 'to keep',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
        };
        await renderConnectedEditor({ improveMeanings: () => ({ meanings: [toKeep] }) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(englishMeanings()).toEqual(['to keep, guard']);
        expect(meaningsList().getByText(wholeText('Claude: “to keep” · Use this'))).toBeTruthy();

        const useThis = meaningsList().getByRole('button', { name: /^Use this/ });
        useThis.focus();
        await fireEvent.click(useThis);
        expect(englishMeanings()).toEqual(['to keep']);
        expect(
          meaningsList().getByText(wholeText('Yours: “to keep, guard” · Use this')),
        ).toBeTruthy();
        expect(document.activeElement).toBe(useThis);
      });
    });

    describe('when Claude disagrees with a preposition chosen', () => {
      test('keeps it, and says so until another is chosen', async () => {
        await renderConnectedEditor({ improveMeanings: () => laazorOverridden });
        await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
        await choosePreposition('to help', 'אֶת');
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to assist');
        await clickImprove();
        expect(chosenPreposition('to help')).toBe('אֶת');
        const note = 'Claude would choose “לְ־”. לעזור takes ל before the person helped (עוזר לו).';
        expect(screen.getByText(wholeText(note))).toBeTruthy();

        await choosePartOfSpeech('Other');
        expect(screen.queryByText(wholeText(note))).toBeNull();
        await choosePartOfSpeech('Verb');
        expect(screen.getByText(wholeText(note))).toBeTruthy();

        await choosePreposition('to help', 'לְ־');
        expect(screen.queryByText(wholeText(note))).toBeNull();
      });
    });

    describe('when a meaning is still without a preposition', () => {
      test('says so by the button until the learner chooses one', async () => {
        await renderConnectedEditor({ improveMeanings: () => ({ meanings: [] }) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(status()).toBe(
          'A meaning still has no preposition. ' +
            'Click “Improve with Claude” to ask again, or leave “Not sure”.',
        );
        await choosePreposition('to keep, guard', 'אֶת');
        expect(status()).toBe('');
      });
    });

    describe('when the learner types while Claude answers', () => {
      test('loses nothing typed', async () => {
        const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
        await renderConnectedEditor({ improveMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(improveButton());
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to save');
        send(lishmorSplit);
        await waitFor(() => expect(chosenPreposition('to keep, guard')).toBe('אֶת'));
        expect(englishMeanings()).toEqual(['to keep, guard', 'to save', 'to guard, look after']);
      });

      test('isn’t done until Claude answers, even with every preposition chosen', async () => {
        const { reply, send } = heldReply<MeaningSuggestions>();
        const replies = [() => lishmorSplit, reply];
        await renderConnectedEditor({
          improveMeanings: (request) => replies.shift()?.(request) ?? { meanings: [] },
        });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 3'), 'to save');
        await fireEvent.click(improveButton());
        await choosePreposition('to save', 'אֶת');
        expect(improveButton().getAttribute('aria-busy')).toBe('true');

        const toSave = { english: 'to save', fromRowIndex: 2, fromDefinitionIndices: [] };
        send({ meanings: [{ ...toSave, preposition: 'ל' }] });
        expect(await screen.findByRole('button', { name: '✓ Improved by Claude' })).toBeTruthy();
      });
    });

    describe('when the word changes while Claude answers', () => {
      test('drops the answer, saying why', async () => {
        const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
        await renderConnectedEditor({ improveMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(improveButton());
        await typeInto(input('Infinitive, without niqqud'), 'לעזור');
        send(lishmorSplit);
        await waitFor(() => expect(status()).toMatch(/^You changed the word while Claude/));
        expect(chosenPreposition('to keep, guard')).toBeUndefined();
        expect(offeredMeanings()).toEqual([]);
      });

      test('drops the answer about an entry since undone', async () => {
        const { reply: improveMeanings, send } = heldReply<MeaningSuggestions>();
        await renderConnectedEditor({ lookup: foundInDictionary(kelevEntry), improveMeanings });
        await fillInputs({ word: 'כלב', wordPointed: 'כֶּלֶב', gloss: 'dog' });
        await choosePartOfSpeech('Noun');
        await pickEntry(kelevEntry);
        await fireEvent.click(improveButton());
        await waitFor(() => expect(meaningsRequests()).toHaveLength(1));
        await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
        send(kelevShortened);
        await waitFor(() => expect(status()).toMatch(/^You changed the word while Claude/));
        expect(offeredMeanings()).toEqual([]);
      });
    });

    describe('when the call fails', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          improveMeanings: throwClaudeDeclined,
        });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(status()).toBe("Claude couldn't improve the meanings. Claude declined to answer.");
        expect(improveButton().disabled).toBe(false);
      });

      test('says that Claude is off, once it is', async () => {
        const access: ClaudeAccess = { kind: 'noCredit' };
        stubAddon({
          improveMeanings: () => {
            throw new ClaudeOffError(access);
          },
        });
        const onclaudeoff = vi.fn();
        renderEditor({ onclaudeoff });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(onclaudeoff).toHaveBeenCalledExactlyOnceWith(access);
      });
    });

    describe('before there is a word', () => {
      test('is disabled, saying why', async () => {
        await renderConnectedEditor();
        expect(improveButton().disabled).toBe(true);
        expect(status()).toBe('Type the word first.');
      });
    });
  });
});
