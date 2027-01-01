import { expect, type Page } from '@playwright/test';
import {
  attachImages,
  checkTrickyForm,
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  teachOnlyMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.describe('for שולחן, whose plural has the ending of the other gender', () => {
  test.beforeEach(async ({ page }) => {
    await typeWordIntoNewCard(page, 'שולחן');
    await pickWiktionaryEntry(page, /^table/);
    await teachOnlyMeaning(page, 'table');
  });

  test('offer', async ({ page }) => {
    await expectScreenshots(trickyForms(page), 'offer');
  });

  test('checked', async ({ page }) => {
    await checkTrickyForm(page);
    await expectScreenshots(trickyForms(page), 'checked');
  });

  test('images-without-an-answer', async ({ page }) => {
    await checkTrickyForm(page);
    await page.getByRole('textbox', { name: /^Tricky form 1: Hebrew answer/ }).fill('');
    await attachImages(page, 'Images for Tricky form 1: English prompt', 'tabby-cat.jpg');
    await expect(page.getByText("Anki won't make a card with these images until")).toBeVisible();
    await expectScreenshots(trickyForms(page), 'images-without-an-answer');
  });
});

// One checked, whose English the app can't write, and one not.
test('two-offers', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אב');
  await pickWiktionaryEntry(page, /^father/);
  await teachOnlyMeaning(page, 'father');
  await page.getByLabel('Feminine plural, with niqqud').fill('אִמָּהוֹת');
  await trickyForms(page).getByText('Study a card for אִמָּהוֹת').click();
  await expect(page.getByText('Write the English for')).toBeVisible();
  await expectScreenshots(trickyForms(page), 'two-offers');
});

test.describe('for כלב, which has a card in Anki', () => {
  test.beforeEach(async ({ page }) => {
    await openNoteFromDeck(page, 'כלב');
    await expect(trickyForms(page).getByRole('checkbox')).toBeChecked();
  });

  test('in-anki', async ({ page }) => {
    await expect(trickyForms(page).getByRole('img')).toHaveJSProperty('complete', true);
    await expectScreenshots(trickyForms(page), 'in-anki');
  });

  test('off', async ({ page }) => {
    await trickyForms(page)
      .getByText(/^Study a card for/)
      .click();
    await expectScreenshots(trickyForms(page), 'off');
  });
});

function trickyForms(page: Page) {
  return sectionTitled(page, 'Tricky forms');
}
