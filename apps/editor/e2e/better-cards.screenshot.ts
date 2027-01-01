import {
  addComment,
  addExample,
  addTrickyForm,
  pickWiktionaryEntry,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.beforeEach(async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
});

test('nothing-used', async ({ page }) => {
  await expectScreenshots(sectionTitled(page, 'Make your cards better'), 'nothing-used');
});

test('every-part', async ({ page }) => {
  await addExample(page);
  await addTrickyForm(page);
  await addComment(page);
  await expectScreenshots(sectionTitled(page, 'Make your cards better'), 'every-part');
});
