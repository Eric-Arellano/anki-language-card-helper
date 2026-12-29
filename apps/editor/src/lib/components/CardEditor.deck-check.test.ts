// @vitest-environment jsdom
import type { NoteInfo } from '@anki-hebrew/anki/client.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote, loadedNote } from '#tests/real-notes.ts';
import {
  addToDeck,
  chooseNoun,
  choosePartOfSpeech,
  fillInputs,
  input,
  renderConnectedEditor,
  typeInto,
} from './testing/editor-page.ts';
import { ankiSearches } from './testing/requests-made.ts';

describe('CardEditor', () => {
  describe('when the word is in the deck', () => {
    test('warns, naming the note', async () => {
      await renderConnectedEditor({ foundByWord: [noteInfo('כלב')] });
      await typeInto(input('Hebrew word, without niqqud'), 'כלב');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Already in your deck: edit it instead?')).toBeTruthy();
      expect(within(check).getByRole('button', { name: /כֶּלֶב/ })).toBeTruthy();
    });
  });

  describe('when only related notes are in the deck', () => {
    test('lists them without warning', async () => {
      await renderConnectedEditor({ foundByWord: [noteInfo('בית משפט')] });
      await typeInto(input('Hebrew word, without niqqud'), 'בית');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Related words in your deck')).toBeTruthy();
      expect(within(check).queryByText('Already in your deck: edit it instead?')).toBeNull();
    });
  });

  describe('when notes share the root', () => {
    test('lists them under the root', async () => {
      const requests = await renderConnectedEditor({ foundByRoot: [noteInfo('בית ספר')] });
      await typeInto(input('Hebrew word, without niqqud'), 'ספר');
      await choosePartOfSpeech('Noun');
      await typeInto(input('Root, like דבר or ד.ב.ר'), 'ס.פ.ר');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect((await within(check).findByText('Same root')).textContent).toContain('ס־פ־ר');
      expect(within(check).getByRole('button', { name: /בֵּית סֵפֶר/ })).toBeTruthy();
      expect(ankiSearches(requests)).toContain('"note:Hebrew" "Root:ס־פ־ר"');
    });
  });

  describe('when the word is not in the deck', () => {
    test('says so quietly', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      expect(await screen.findByText('Not in the deck yet.')).toBeTruthy();
    });
  });

  describe('once the word is added', () => {
    test('no longer says that it is not in the deck, nor lists it as another note', async () => {
      const foundByWord: NoteInfo[] = [];
      const requests = await renderConnectedEditor({ foundByWord });
      await fillInputs({ word: 'כלב', pointed: 'כֶּלֶב', gloss: 'dog' });
      await chooseNoun('Masculine');
      expect(await screen.findByText('Not in the deck yet.')).toBeTruthy();
      await addToDeck(requests);
      expect(screen.queryByText('Not in the deck yet.')).toBeNull();

      // The stub gives each note it adds this id.
      foundByWord.push({ ...noteInfo('כלב'), noteId: 1 });
      foundByWord.push(noteInfo('בית משפט'));
      await typeInto(input('Root, like דבר or ד.ב.ר'), 'כ.ל.ב');
      const check = within(screen.getByRole('region', { name: 'Already in the deck' }));
      expect(await check.findByText('Related words in your deck')).toBeTruthy();
      expect(check.getAllByRole('listitem')).toHaveLength(1);
    });
  });

  describe('while editing a note', () => {
    test('leaves the note out', async () => {
      await renderConnectedEditor(
        { foundByWord: [noteInfo('בית'), noteInfo('בית משפט')] },
        loadedNote('בית'),
      );
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Related words in your deck')).toBeTruthy();
      expect(
        within(check)
          .getAllByRole('listitem')
          .map((item) => within(item).getByText('בֵּית מִשְׁפָּט')),
      ).toHaveLength(1);
    });

    test('lists another note with the spelling as another, not as this one', async () => {
      await renderConnectedEditor(
        { foundByWord: [{ ...noteInfo('כלב'), noteId: 1 }] },
        kelevNote(),
      );
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Also in your deck with this spelling')).toBeTruthy();
    });
  });

  describe('when it finds only the note being edited', () => {
    test('says nothing, rather than that the word is not in the deck', async () => {
      await renderConnectedEditor({ foundByWord: [noteInfo('כלב')] }, kelevNote());
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      await waitFor(() => expect(check.textContent?.trim()).toBe(''));
    });
  });
});
