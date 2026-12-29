// @vitest-environment jsdom
import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { kelevNote } from '#tests/real-notes.ts';
import {
  addComment,
  choosePartOfSpeech,
  noteField,
  renderConnectedEditor,
  renderEditor,
  typeInto,
} from './testing/editor-page.ts';
import { stubAddon } from './testing/stub-addon.ts';

describe('CardEditor', () => {
  describe('the comments', () => {
    function comments() {
      return screen.queryByLabelText('Comments', { selector: 'textarea' });
    }

    function commentButton() {
      return screen.queryByRole('button', { name: '+ Add a comment to show with the answer' });
    }

    test('wait behind a button, which shows them and moves to them', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Adverb');
      expect(comments()).toBeNull();

      await addComment();
      expect(document.activeElement).toBe(noteField('Comments'));
      expect(commentButton()).toBeNull();
    });

    test('stay once they are emptied again', async () => {
      await renderConnectedEditor({}, kelevNote({ Comments: 'Barks.' }));
      expect(commentButton()).toBeNull();
      await typeInto(noteField('Comments'), '');
      expect(comments()).not.toBeNull();
    });

    describe('for a word whose last window emptied them unsaved', () => {
      test('show, so the learner sees what a save removes', () => {
        stubAddon();
        const draft = emptyCardDraft();
        draft.inputs.partOfSpeech = 'noun';
        renderEditor({
          openedNote: kelevNote({ Comments: 'Barks.' }),
          restoredWord: { draft, picked: undefined },
        });
        expect(noteField('Comments').value).toBe('');
      });
    });
  });
});
