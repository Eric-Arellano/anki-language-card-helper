import { expect } from '@playwright/test';
import {
  addVariant,
  attachImages,
  pickWiktionaryEntry,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('images-without-an-answer', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await addVariant(page);
  await attachImages(page, 'Images for Variant 1: English prompt', 'tabby-cat.jpg');
  await expect(page.getByText('No card shows these images until')).toBeVisible();
  await expectScreenshots(sectionTitled(page, 'Unusual variants'), 'images-without-an-answer');
});
