import {
  addComment,
  betterCardsRow,
  pickWiktionaryEntry,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

// An English comment reads left to right even when it starts with a Hebrew word.
test('english-comment-starting-in-hebrew', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await addComment(page);
  const comments = betterCardsRow(page, 'Comments');
  await comments.getByRole('textbox').fill('ספר you read, not a barber.');
  await expectScreenshots(comments, 'english-comment-starting-in-hebrew');
});
