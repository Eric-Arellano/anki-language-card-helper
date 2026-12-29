// @vitest-environment jsdom

import type { MeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  descriptions,
  englishMeanings,
  fillInputs,
  input,
  meaningsList,
  pickEntry,
  renderConnectedEditor,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { meaningsRequests } from './testing/requests-made.ts';
import { foundInDictionary, heldReply, throwClaudeDeclined } from './testing/stub-addon.ts';

const amarEntry = realEntry('אמר', 'verb');
const yashavEntry = realEntry('ישב', 'verb');
const chikaEntry = realEntry('חיכה', 'verb');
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

/** Clicks the button, and waits for Claude's answer, which takes the button away if it did all. */
async function clickImprove() {
  await fireEvent.click(improveButton());
  await waitFor(() => expect(queryImproveButton()?.getAttribute('aria-busy')).not.toBe('true'));
}

async function typeVerb(word: string, pointed: string, gloss: string) {
  await fillInputs({ word, pointed, gloss });
  await choosePartOfSpeech('Verb');
}

/** Each checkbox's words, with whether it is checked. */
function choices(): [string, boolean][] {
  return meaningsList()
    .queryAllByRole<HTMLInputElement>('checkbox')
    .map((checkbox) => [
      checkbox.closest('label')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      checkbox.checked,
    ]);
}

describe('CardEditor', () => {
  describe('improving a noun’s meanings', () => {
    test('asks with the picked entry’s definitions, and shortens them', async () => {
      await renderConnectedEditor({
        lookup: foundInDictionary(kelevEntry),
        improveMeanings: () => kelevShortened,
      });
      await pickEntry(kelevEntry);
      expect(improveButton().title).not.toMatch(/preposition/);
      await clickImprove();
      expect(meaningsRequests()).toEqual([
        {
          partOfSpeech: 'noun',
          word: 'כלב',
          pointed: 'כֶּלֶב',
          meanings: [],
          dictionaryDefinitions: kelevEntry.definitions.map((english) => ({
            english,
            isCovered: false,
          })),
          dictionaryPrepositions: [],
        },
      ]);
      expect(queryImproveButton()).toBeNull();
      expect(englishMeanings()).toEqual(['dog', '(derogatory) scoundrel, bastard']);
    });

    test('shows no button for a meaning the learner typed', async () => {
      await renderConnectedEditor();
      await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
      await choosePartOfSpeech('Noun');
      expect(queryImproveButton()).toBeNull();
    });
  });

  describe('improving a verb’s meanings', () => {
    test('asks with the verb, its niqqud, and each meaning with any preposition chosen', async () => {
      await renderConnectedEditor({
        improveMeanings: () => lishmorSplit,
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'to assist');
      await clickImprove();
      expect(meaningsRequests()).toEqual([
        {
          partOfSpeech: 'verb',
          word: 'לעזור',
          pointed: 'לַעֲזֹר',
          meanings: [{ english: 'to help', preposition: 'את' }, { english: 'to assist' }],
          dictionaryDefinitions: [],
          dictionaryPrepositions: [],
        },
      ]);
    });

    test('asks without a preposition the human cleared', async () => {
      await renderConnectedEditor({
        improveMeanings: () => lishmorSplit,
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await choosePreposition('to help', 'Not sure');
      expect(chosenPreposition('to help')).toBeUndefined();
      await clickImprove();
      expect(meaningsRequests()).toEqual([
        {
          partOfSpeech: 'verb',
          word: 'לעזור',
          pointed: 'לַעֲזֹר',
          meanings: [{ english: 'to help' }],
          dictionaryDefinitions: [],
          dictionaryPrepositions: [],
        },
      ]);
    });

    test('asks with the picked entry’s definitions and prepositions', async () => {
      await renderConnectedEditor({ lookup: foundInDictionary(chikaEntry) });
      await pickEntry(chikaEntry);
      await clickImprove();
      expect(meaningsRequests()).toEqual([
        {
          partOfSpeech: 'verb',
          word: 'לחכות',
          pointed: 'לְחַכּוֹת',
          meanings: [],
          dictionaryDefinitions: [
            { english: 'to wait, wait for [with לְ־ ‘for’]', isCovered: false },
          ],
          dictionaryPrepositions: ['ל'],
        },
      ]);
    });

    describe('with a definition Claude makes two meanings of', () => {
      async function improveAmar() {
        await renderConnectedEditor({
          lookup: foundInDictionary(amarEntry),
          improveMeanings: () => amarSplit,
        });
        await pickEntry(amarEntry);
        await typeInto(input('Infinitive, without niqqud'), 'לומר');
        for (const name of ['to intend', 'to mean']) {
          await fireEvent.click(meaningsList().getByRole('checkbox', { name }));
        }
        await clickImprove();
      }

      test('puts both on the card in its place, and leaves the rest unchecked', async () => {
        await improveAmar();
        expect(choices()).toEqual([
          ['to say', true],
          ['to tell (someone)', true],
          ['to intend', false],
          ['to mean', false],
        ]);
        expect(englishMeanings()).toEqual(['to say', 'to tell (someone)']);
        expect(chosenPreposition('to say')).toBe('אֶת');
        expect(chosenPreposition('to tell (someone)')).toBe('לְ־');
        expect(
          meaningsList().getAllByText(wholeText('Wiktionary: “to say, tell” · Use this')),
        ).toHaveLength(1);
        expect(
          meaningsList().getAllByText(wholeText('Split by Claude from “to say, tell”')),
        ).toHaveLength(1);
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

      test('leaves nothing for the button to do', async () => {
        await improveAmar();
        expect(queryImproveButton()).toBeNull();
      });

      test('goes with the rest once the entry is undone', async () => {
        await improveAmar();
        await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
        expect(choices()).toEqual([]);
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
        expect(englishMeanings()).toEqual(['to sit, sit down', settle]);

        await fireEvent.click(meaningsList().getByRole('button', { name: 'Separate' }));
        expect(englishMeanings()).toEqual(['to be sitting', 'to sit down', settle]);
        expect(
          meaningsList().getByText(
            wholeText('Claude combined these 2 as “to sit, sit down” · Combine again'),
          ),
        ).toBeTruthy();
        const combineAgain = meaningsList().getByRole('button', { name: 'Combine again' });
        await waitFor(() => expect(document.activeElement).toBe(combineAgain));

        await fireEvent.click(combineAgain);
        expect(englishMeanings()).toEqual(['to sit, sit down', settle]);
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
        await fireEvent.click(improveButton());
        row.focus();
        await waitFor(() => expect(queryImproveButton()).toBeNull());
        expect(englishMeanings()).toEqual(['to keep, guard', 'to guard, look after']);
        expect(chosenPreposition('to keep, guard')).toBe('אֶת');
        expect(choices()).toEqual([['to guard, look after', true]]);
        expect(meaningsList().getByText('Added by Claude')).toBeTruthy();
        expect(document.activeElement).toBe(row);
        expect(input('English meaning')).toBe(row);
      });

      test('brings the button back for another one', async () => {
        await renderConnectedEditor({ improveMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        expect(queryImproveButton()).toBeNull();
        await typeInto(input('English meaning 3'), 'to save');
        expect(queryImproveButton()).not.toBeNull();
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

        await choosePreposition('to help', 'לְ־');
        expect(screen.queryByText(wholeText(note))).toBeNull();
      });
    });

    describe('when a meaning is still without a preposition', () => {
      test('says so by the button', async () => {
        await renderConnectedEditor({ improveMeanings: () => ({ meanings: [] }) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(status()).toBe(
          'Claude left a meaning without a preposition. ' +
            'Click “Improve with Claude” to ask again, or leave “Not sure”.',
        );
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
        expect(choices()).toEqual([]);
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
    });

    describe('before there is a meaning', () => {
      test('shows no button', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        expect(queryImproveButton()).toBeNull();
      });
    });

    describe('before there is a verb', () => {
      test('is disabled, saying why', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        await typeInto(input('English meaning'), 'to keep');
        expect(improveButton().disabled).toBe(true);
        expect(status()).toBe('Type the word first.');
      });
    });
  });
});
