import { expect } from '@playwright/test';
import {
  addTrickyForm,
  attachImages,
  betterCardsRow,
  pickWiktionaryEntry,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('images-without-an-answer', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await addTrickyForm(page);
  await attachImages(page, 'Images for Tricky form 1: English prompt', 'tabby-cat.jpg');
  await expect(page.getByText("Anki won't make a card with these images until")).toBeVisible();
  await expectScreenshots(betterCardsRow(page, 'Tricky forms'), 'images-without-an-answer');
});
