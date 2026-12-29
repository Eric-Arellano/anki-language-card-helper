// @vitest-environment jsdom

import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { NoteCheck } from '#lib/ai/check.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  CARDS_FOR_DAG,
  type ConnectedReplies,
  claudeAnswered,
  descriptions,
  fillDag,
  input,
  pressCmdEnter,
  renderConnectedEditor,
  saveBar,
  typeExample,
  typeInto,
  wholeText,
} from './testing/editor-page.ts';
import { addRequests, checkRequests, saveRequests } from './testing/requests-made.ts';
import { type AddonReplies, heldReply, throwClaudeDeclined } from './testing/stub-addon.ts';

const wrongGender: NoteCheck = {
  findings: [
    {
      field: 'examples',
      problem: 'דג is masculine, so גדולה should be גדול.',
      rewrite: 'הדג גדול. — The fish is big.',
    },
  ],
};

function checkSection() {
  return screen.getByRole('region', { name: "Claude's check" });
}

async function renderWithClaude(replies: ConnectedReplies = {}, note?: LoadedNote) {
  return renderConnectedEditor({ check: () => wrongGender, ...replies }, note);
}

// דג, ready to add.
async function fillDagReady() {
  await fillDag();
}

describe('CardEditor', () => {
  describe('checking a new note', () => {
    test('says what a check costs, on the button that asks for one', async () => {
      await renderWithClaude();
      await fillDagReady();
      expect(descriptions(screen.getByRole('button', { name: 'Check and add' }))).toEqual([
        CLAUDE_CALL_COST,
      ]);
      expect(descriptions(screen.getByRole('button', { name: 'Add without check' }))).toEqual([]);
    });

    test('offers no Check only, since Check and add stops at the review', async () => {
      await renderWithClaude();
      await fillDagReady();
      expect(screen.queryByRole('button', { name: 'Check only' })).toBeNull();
    });

    test('reviews it on the first Cmd+Enter, sending its fields, and adds on the second', async () => {
      const requests = await renderWithClaude();
      await fillDagReady();
      await typeExample(1, { hebrew: 'הדג גדולה.', english: 'The fish is big.' });
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      expect(addRequests(requests)).toEqual([]);
      expect(checkRequests()).toEqual([
        {
          partOfSpeech: 'other',
          fields: fromAnkiFields({
            ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
            Word: 'דג',
            'Word pointed': 'דָּג',
            Meanings: 'fish',
            Answer: 'דג',
            'Answer pointed': 'דָּג',
            'Part of speech': 'other',
            Examples:
              '<bdi lang="he"><b>הדג</b> גדולה.</bdi><span class="sep"> — </span>' +
              '<span lang="en">The fish is big.</span>',
          }),
        },
      ]);

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
    });

    test('shows each finding with its field and rewrite', async () => {
      await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkSection().textContent?.replace(/\s+/g, ' ').trim()).toBe(
        'Claude found these. Fix what you agree with: ' +
          'Examples: דג is masculine, so גדולה should be גדול. Try: הדג גדול. — The fish is big.',
      );
    });

    test('shows a rewrite of an English field left to right, even when it starts in Hebrew', async () => {
      const rewrite = 'דג is masculine.';
      await renderWithClaude({
        check: () => ({
          findings: [{ field: 'comments', problem: 'The gender is wrong.', rewrite }],
        }),
      });
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
      expect((await within(checkSection()).findByText(rewrite)).getAttribute('dir')).toBe('ltr');
    });

    test('says so when Claude finds nothing', async () => {
      await renderWithClaude({ check: () => ({ findings: [] }) });
      await fillDagReady();
      await pressCmdEnter();
      expect(await screen.findByText('Claude found no problems.')).toBeTruthy();
    });

    describe('when the check fails', () => {
      test('says why, and still adds', async () => {
        const requests = await renderWithClaude({
          check: throwClaudeDeclined,
        });
        await fillDagReady();
        await pressCmdEnter();
        expect(
          await screen.findByText("Claude couldn't check this word. Claude declined to answer."),
        ).toBeTruthy();
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
      });
    });

    describe('before Claude answers', () => {
      test('refuses to add until it does', async () => {
        const { reply: check, send } = heldReply<NoteCheck>();
        const requests = await renderWithClaude({ check });
        await fillDagReady();
        await pressCmdEnter();
        expect(screen.getByText('Claude is checking this word…')).toBeTruthy();
        const addToDeck = screen.getByRole('button', { name: 'Add to deck' }) as HTMLButtonElement;
        expect(addToDeck.disabled).toBe(true);
        await pressCmdEnter();
        await fireEvent.click(addToDeck);
        expect(addRequests(requests)).toEqual([]);

        send(wrongGender);
        await within(checkSection()).findByText(/should be גדול/);
        expect(addToDeck.disabled).toBe(false);
        await pressCmdEnter();
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
      });
    });

    describe('when cancelled', () => {
      test('adds nothing, and abandons the check', async () => {
        const { reply: check, signal } = heldReply<NoteCheck>();
        const requests = await renderWithClaude({ check });
        await fillDagReady();
        await pressCmdEnter();
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(signal()?.aborted).toBe(true);
        expect(screen.getByRole('button', { name: 'Check and add' })).toBeTruthy();
        expect(addRequests(requests)).toEqual([]);
      });
    });
  });

  describe('checking an edit', () => {
    test('shows the findings beside what will change', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      expect(screen.getByText('Saving will change these fields in Anki:')).toBeTruthy();
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests()[0]).toMatchObject({
        partOfSpeech: 'noun',
        fields: { meanings: 'hound' },
      });

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toHaveLength(1);
    });
  });

  describe('changing the note during a review', () => {
    const OUTDATED = 'You changed this word after Claude checked it.';

    // Claude finds the wrong gender, then answers the fix with `recheck`.
    async function reviewThenFix(recheck: NonNullable<AddonReplies['check']> = () => wrongGender) {
      let replies = 0;
      const requests = await renderWithClaude({
        check: (body, signal) => (++replies === 1 ? wrongGender : recheck(body, signal)),
      });
      await fillDagReady();
      await typeExample(1, { hebrew: 'הדג גדולה.', english: 'The fish is big.' });
      await pressCmdEnter();
      await within(checkSection()).findByText(/should be גדול/);
      await typeExample(1, { hebrew: 'הדג גדול.', english: 'The fish is big.' });
      return requests;
    }

    function buttonNames() {
      return saveBar()
        .getAllByRole('button')
        .map((button) => button.textContent?.replace(/\s+/g, ' ').trim());
    }

    test('offers nothing new while the note is as Claude checked it', async () => {
      await renderWithClaude();
      await fillDagReady();
      await pressCmdEnter();
      await within(checkSection()).findByText(/should be גדול/);
      expect(buttonNames()).toEqual(['Add to deck ⌘↵', 'Cancel']);
      expect(screen.queryByText(OUTDATED)).toBeNull();
    });

    test("keeps Claude's findings, saying they are outdated, and offers the bar's choices", async () => {
      await reviewThenFix();
      expect(within(checkSection()).getByText(OUTDATED)).toBeTruthy();
      expect(within(checkSection()).getByText(/should be גדול/)).toBeTruthy();
      expect(buttonNames()).toEqual([
        `Check and add ${CLAUDE_CALL_COST} ⌘↵`,
        'Add without check',
        'Cancel',
      ]);
      expect(screen.queryByText(/^Adding /)).toBeNull();
    });

    describe('checking and adding', () => {
      test('adds on Cmd+Enter once Claude finds no problems', async () => {
        const requests = await reviewThenFix(() => ({ findings: [] }));
        await pressCmdEnter();
        await screen.findByText('Added to the deck.');
        expect(checkRequests()).toHaveLength(2);
        expect(addRequests(requests)).toHaveLength(1);
      });

      test('waits for the next Cmd+Enter when Claude finds more', async () => {
        const requests = await reviewThenFix();
        await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
        await claudeAnswered();
        expect(checkRequests()).toHaveLength(2);
        expect(addRequests(requests)).toEqual([]);
        expect(buttonNames()).toEqual(['Add to deck ⌘↵', 'Cancel']);
        expect(screen.queryByText(OUTDATED)).toBeNull();

        await pressCmdEnter();
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
      });

      test('waits when the check fails', async () => {
        const requests = await reviewThenFix(throwClaudeDeclined);
        await pressCmdEnter();
        await screen.findByText("Claude couldn't check this word. Claude declined to answer.");
        expect(addRequests(requests)).toEqual([]);
        expect(buttonNames()).toEqual(['Add to deck ⌘↵', 'Cancel']);
      });

      test('waits when the note changes while Claude checks', async () => {
        const { reply, send } = heldReply<NoteCheck>();
        const requests = await reviewThenFix(reply);
        await pressCmdEnter();
        await typeExample(1, { hebrew: 'הדג הגדול.', english: 'The big fish.' });
        send({ findings: [] });
        await claudeAnswered();
        expect(addRequests(requests)).toEqual([]);
        expect(within(checkSection()).getByText(OUTDATED)).toBeTruthy();
      });
    });

    describe('of a loaded note', () => {
      test('offers Check only, which checks without saving', async () => {
        let replies = 0;
        const requests = await renderWithClaude(
          {
            notes: [kelevNote()],
            check: () => (++replies === 1 ? wrongGender : { findings: [] }),
          },
          kelevNote(),
        );
        await screen.findByRole('button', { name: 'Suggest with Claude' });
        await typeInto(input('English meaning'), 'hound');
        await pressCmdEnter();
        await within(checkSection()).findByText(/should be גדול/);
        await typeInto(input('English meaning'), 'puppy');
        expect(buttonNames()).toEqual([
          `Check and save ${CLAUDE_CALL_COST} ⌘↵`,
          'Save without check',
          `Check only ${CLAUDE_CALL_COST}`,
          'Cancel',
        ]);

        await fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
        await within(checkSection()).findByText('Claude found no problems.');
        expect(checkRequests()).toHaveLength(2);
        expect(saveRequests(requests)).toEqual([]);
        expect(buttonNames()).toEqual(['Save changes ⌘↵', 'Cancel']);
      });
    });

    describe('adding without a check', () => {
      test('adds the fix without asking Claude again', async () => {
        const requests = await reviewThenFix();
        await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
        expect(checkRequests()).toHaveLength(1);
      });

      test('abandons a check of an earlier version', async () => {
        const { reply, signal } = heldReply<NoteCheck>();
        const requests = await reviewThenFix(reply);
        await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
        await typeExample(1, { hebrew: 'הדג הגדול.', english: 'The big fish.' });
        await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
        await screen.findByText('Added to the deck.');
        expect(signal()?.aborted).toBe(true);
        expect(addRequests(requests)).toHaveLength(1);
      });
    });

    test('offers no check when the review skipped it', async () => {
      await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      await typeExample(1, { hebrew: 'הדג גדול.', english: 'The fish is big.' });
      expect(buttonNames()).toEqual(['Add to deck ⌘↵', 'Cancel']);
    });
  });

  describe('skipping the check', () => {
    test('reviews a new note without asking Claude, and adds on confirming', async () => {
      const requests = await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();
      expect(addRequests(requests)).toEqual([]);

      await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
      expect(checkRequests()).toEqual([]);
    });

    test('saves an edit on confirming, without asking Claude', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      const skip = screen.getByRole('button', { name: 'Save without check' }) as HTMLButtonElement;
      expect(skip.disabled).toBe(true);
      await typeInto(input('English meaning'), 'hound');
      await fireEvent.click(skip);
      expect(screen.getByText('Saving will change these fields in Anki:')).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toHaveLength(1);
      expect(checkRequests()).toEqual([]);
    });

    test('hides an earlier check, and abandons one still running', async () => {
      const { reply: check, signal } = heldReply<NoteCheck>();
      await renderWithClaude({ check, notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await typeInto(input('English meaning'), 'hound');
      await fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Save without check' }));
      expect(signal()?.aborted).toBe(true);
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();
      expect(
        (screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement).disabled,
      ).toBe(false);
    });
  });

  describe('checking only', () => {
    function checkOnly() {
      return screen.getByRole('button', { name: 'Check only' });
    }

    test('checks a loaded note with nothing changed, saving nothing', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      expect(
        (screen.getByRole('button', { name: 'Check and save' }) as HTMLButtonElement).disabled,
      ).toBe(true);
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests()[0]).toMatchObject({
        partOfSpeech: 'noun',
        fields: { word: 'כלב', meanings: 'dog' },
      });
      expect(saveRequests(requests)).toEqual([]);
    });

    describe('when nothing changed since the last check', () => {
      test('shows the last answer rather than asking again', async () => {
        await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
        await screen.findByRole('button', { name: 'Suggest with Claude' });
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        expect(checkRequests()).toHaveLength(1);
      });

      test('reviews with the last answer, and saves without waiting', async () => {
        const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
        await screen.findByRole('button', { name: 'Suggest with Claude' });
        await typeInto(input('English meaning'), 'hound');
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        await pressCmdEnter();
        expect(screen.getByText('Saving will change these fields in Anki:')).toBeTruthy();
        expect(within(checkSection()).getByText(/should be גדול/)).toBeTruthy();
        await pressCmdEnter();
        await screen.findByText('Saved to Anki.');
        expect(saveRequests(requests)).toHaveLength(1);
        expect(checkRequests()).toHaveLength(1);
      });
    });

    test('asks again once a field changes', async () => {
      await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      await typeInto(input('English meaning'), 'hound');
      expect(
        within(checkSection()).getByText('You changed this word after Claude checked it.'),
      ).toBeTruthy();
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests()).toHaveLength(2);
    });

    test('asks again after a check fails', async () => {
      let replies = 0;
      await renderWithClaude(
        {
          check: () => (++replies === 1 ? throwClaudeDeclined() : wrongGender),
          notes: [kelevNote()],
        },
        kelevNote(),
      );
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await fireEvent.click(checkOnly());
      await screen.findByText("Claude couldn't check this word. Claude declined to answer.");
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests()).toHaveLength(2);
    });
  });
});
