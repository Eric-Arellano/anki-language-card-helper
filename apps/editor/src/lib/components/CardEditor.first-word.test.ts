// @vitest-environment jsdom

import { screen, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { AnkiSetup } from '#lib/api/anki.ts';
import { ADDING_WORDS_PAGE_URL, STUDYING_PAGE_URL } from '#lib/site.ts';
import { kelevNote } from '#tests/real-notes.ts';
import {
  fillDag,
  input,
  pressCmdEnter,
  renderEditor,
  saveBar,
  typeInto,
  wordInput,
} from './testing/editor-page.ts';
import { ankiIsSetUp, deckWasRenamed, heldReply, stubAddon } from './testing/stub-addon.ts';

const GUIDE_LINK = 'See how to add a word';
const STUDYING_LINK = 'See how to study your deck';
const READY = 'Ready to add.';
const REQUIRED_PART_ENDS =
  'Your word needs only the parts above. Each section below makes its cards better.';

const importedDeck: AnkiSetup = { ...ankiIsSetUp, hasAddedWord: false };

// Without Claude, so a review shows as soon as it opens.
async function openWith(setup: AnkiSetup, note?: ReturnType<typeof kelevNote>) {
  const requests = stubAddon({ setup: () => setup, notes: note === undefined ? [] : [note] });
  renderEditor({ openedNote: note, claude: { kind: 'noKey' } });
  await waitFor(() => expect(requests.map(({ path }) => path)).toContain('/api/anki/setup'));
  // The answer has reached the page by the next task.
  await new Promise((resolve) => setTimeout(resolve));
}

async function addDag() {
  await fillDag();
  await pressCmdEnter();
  await pressCmdEnter();
  await screen.findByText('Added to the deck.');
}

describe('CardEditor', () => {
  describe('for a new learner, even with an imported deck', () => {
    test('links to the guide once Anki answers, until they type a word', async () => {
      const { reply, send } = heldReply<AnkiSetup>();
      stubAddon({ setup: () => reply(undefined) });
      renderEditor({ claude: { kind: 'noKey' } });
      expect(screen.queryByRole('link', { name: GUIDE_LINK })).toBeNull();
      send(importedDeck);
      const guide = await screen.findByRole('link', { name: GUIDE_LINK });
      expect(guide.getAttribute('href')).toBe(ADDING_WORDS_PAGE_URL);

      await typeInto(wordInput(), 'ד');
      expect(screen.queryByRole('link', { name: GUIDE_LINK })).toBeNull();
    });

    test('links to Studying after the first add', async () => {
      await openWith(importedDeck);
      await addDag();
      expect(saveBar().getByRole('link', { name: STUDYING_LINK }).getAttribute('href')).toBe(
        STUDYING_PAGE_URL,
      );
    });
  });

  describe('for a learner who has added a word', () => {
    test('shows neither link', async () => {
      await openWith(ankiIsSetUp);
      expect(screen.queryByRole('link', { name: GUIDE_LINK })).toBeNull();
      await addDag();
      expect(screen.queryByRole('link', { name: STUDYING_LINK })).toBeNull();
    });
  });

  describe('for a new learner whose Anki has a problem', () => {
    test('leaves the problem to say what to do first', async () => {
      await openWith({ ...deckWasRenamed, hasAddedWord: false });
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.queryByRole('link', { name: GUIDE_LINK })).toBeNull();
    });
  });

  describe('for a new learner editing a word', () => {
    test('shows no help when they clear the word', async () => {
      await openWith(importedDeck, kelevNote());
      await typeInto(wordInput(), '');
      expect(screen.queryByRole('link', { name: GUIDE_LINK })).toBeNull();
    });

    test('links to nothing after they save it', async () => {
      await openWith(importedDeck, kelevNote());
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(screen.queryByRole('link', { name: STUDYING_LINK })).toBeNull();
    });
  });

  describe('where the required part ends', () => {
    test('says so for a new word', async () => {
      await openWith(ankiIsSetUp);
      const media = screen.getByRole('region', { name: 'Media' });
      expect(media.previousElementSibling).toBe(screen.getByText(REQUIRED_PART_ENDS));
    });

    test('says nothing for a word in the deck', async () => {
      await openWith(ankiIsSetUp, kelevNote());
      expect(screen.queryByText(REQUIRED_PART_ENDS)).toBeNull();
    });
  });

  describe('once nothing is missing', () => {
    test('says a new word is ready, until it is added', async () => {
      await openWith(ankiIsSetUp);
      expect(screen.queryByText(READY)).toBeNull();
      await fillDag();
      expect(await saveBar().findByText(READY)).toBeTruthy();
      await pressCmdEnter();
      expect(screen.queryByText(READY)).toBeNull();
      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(screen.queryByText(READY)).toBeNull();
    });

    test('never says it while editing a word', async () => {
      await openWith(ankiIsSetUp, kelevNote());
      expect(screen.queryByText(READY)).toBeNull();
      await typeInto(input('English meaning'), 'hound');
      expect(screen.queryByText(READY)).toBeNull();
    });
  });
});
