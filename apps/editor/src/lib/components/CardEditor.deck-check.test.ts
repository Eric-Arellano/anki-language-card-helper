// @vitest-environment jsdom
import type { NoteInfo } from '@anki-hebrew/anki/client.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import { outlastTypingPause } from '#tests/typing-pause.ts';
import {
  addToDeck,
  chooseNoun,
  choosePartOfSpeech,
  fillInputs,
  input,
  renderConnectedEditor,
  typeInto,
  wordInput,
} from './testing/editor-page.ts';
import { ankiSearches } from './testing/requests-made.ts';

describe('CardEditor', () => {
  describe('when the word is in the deck', () => {
    test('warns, naming the note, and lists related words after it', async () => {
      await renderConnectedEditor({ foundByWord: [noteInfo('בית'), noteInfo('בית ספר')] });
      await typeInto(wordInput(), 'בית');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Already in your deck: edit it instead?')).toBeTruthy();
      expect(within(check).getByRole('button', { name: /בַּיִת.*house/ })).toBeTruthy();
      expect(within(check).getByText('Related words')).toBeTruthy();
    });
  });

  describe('when only related notes are in the deck', () => {
    test('lists them without warning', async () => {
      await renderConnectedEditor({ foundByWord: [noteInfo('בית משפט')] });
      await typeInto(wordInput(), 'בית');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect(await within(check).findByText('Related words in your deck')).toBeTruthy();
      expect(within(check).queryByText('Already in your deck: edit it instead?')).toBeNull();
    });
  });

  describe('when a note has no niqqud', () => {
    test('names it by its word', async () => {
      const kelev = noteInfo('כלב');
      const unpointed = { ...kelev.fields, 'Word pointed': { value: '', order: 1 } };
      await renderConnectedEditor({ foundByWord: [{ ...kelev, fields: unpointed }] });
      await typeInto(wordInput(), 'כלב');
      const check = within(screen.getByRole('region', { name: 'Already in the deck' }));
      expect(await check.findByRole('button', { name: /^כלב/ })).toBeTruthy();
    });
  });

  describe('when notes share the root', () => {
    test('lists them under the root', async () => {
      const requests = await renderConnectedEditor({ foundByRoot: [noteInfo('בית ספר')] });
      await typeInto(wordInput(), 'ספר');
      await choosePartOfSpeech('Noun');
      await typeInto(input('Root, like דבר or ד.ב.ר'), 'ס.פ.ר');
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      expect((await within(check).findByText('Same root')).textContent).toContain('ס־פ־ר');
      expect(within(check).getByRole('button', { name: /בֵּית סֵפֶר/ })).toBeTruthy();
      expect(ankiSearches(requests)).toContain('"note:Hebrew" "Root:ס־פ־ר"');
    });
  });

  describe('when the search fails', () => {
    test('says so', async () => {
      await renderConnectedEditor({ foundByWord: new Error('Oops.') });
      await typeInto(wordInput(), 'כלב');
      const check = within(screen.getByRole('region', { name: 'Already in the deck' }));
      expect((await check.findByRole('alert')).textContent).toContain(
        "The card helper couldn't search your deck for this word.",
      );
    });
  });

  describe('once the word is added', () => {
    test('no longer says that it is not in the deck, nor lists it as another note', async () => {
      const foundByWord: NoteInfo[] = [];
      const requests = await renderConnectedEditor({ foundByWord });
      await fillInputs({ word: 'כלב', wordPointed: 'כֶּלֶב', gloss: 'dog' });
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
      const requests = await renderConnectedEditor({ foundByWord: [noteInfo('כלב')] }, kelevNote());
      const check = screen.getByRole('region', { name: 'Already in the deck' });
      await outlastTypingPause();
      expect(ankiSearches(requests)).toContain('"note:Hebrew" "Word:*כלב*"');
      expect(check.textContent?.trim()).toBe('');
    });
  });
});
