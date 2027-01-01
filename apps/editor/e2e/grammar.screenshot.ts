import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
  editGrammar,
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('noun-summary', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await expectScreenshots(grammar(page), 'noun-summary');
});

test('verb-summary', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await expectScreenshots(grammar(page), 'verb-summary');
});

test('two-plurals', async ({ page }) => {
  await typeWordIntoNewCard(page, 'כנף');
  await pickWiktionaryEntry(page, /wing$/);
  await expect(grammar(page).getByText('Choose one')).toBeVisible();
  await expectScreenshots(grammar(page), 'two-plurals');
  await grammar(page).getByRole('button', { name: 'Neither' }).click();
  await expectScreenshots(grammar(page), 'neither-plural');
});

test('two-plurals-in-the-fields', async ({ page }) => {
  await typeWordIntoNewCard(page, 'כנף');
  await pickWiktionaryEntry(page, /wing$/);
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'two-plurals-in-the-fields');
});

test('noun-with-feminine', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'noun-with-feminine');
});

test('noun-only-plural', async ({ page }) => {
  await typeWordIntoNewCard(page, 'מים');
  await pickWiktionaryEntry(page, /water/);
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'noun-only-plural');
});

test('letters-differ', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByLabel('Hebrew word, with niqqud').fill('סֵפֶל');
  await page.getByLabel('Root, like').fill('sfr');
  await expect(page.getByText("doesn't have the same letters as")).toBeVisible();
  await expectScreenshots(
    [form(page, 'Hebrew word, with niqqud'), form(page, 'Root, like')],
    'letters-differ',
  );
});

test('verb', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'verb');
});

test('verb-without-infinitive', async ({ page }) => {
  await typeWordIntoNewCard(page, 'דובר');
  await pickWiktionaryEntry(page, 'to be spoken');
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'verb-without-infinitive');
});

test('adjective', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אחר');
  await pickWiktionaryEntry(page, /^other/);
  await editGrammar(page);
  await expectScreenshots(grammar(page), 'adjective');
});

test('changes-to-a-note', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await editGrammar(page);
  await grammar(page).getByText('Feminine', { exact: true }).click();
  await page.getByLabel('Root, like').fill('כלב');
  await expect(grammar(page).getByText('Was “Masculine”')).toBeVisible();
  await expectScreenshots(grammar(page), 'changes-to-a-note');
});

test.describe('with values typed in Anki that no chip offers', () => {
  test.use({ anki: { scenario: 'typed-in-anki' } });

  test('unoffered-binyan', async ({ page }) => {
    await openNoteFromDeck(page, 'ללכת');
    await expect(grammar(page).getByText('Anki has “פעל” here')).toBeVisible();
    await expectScreenshots(form(page, 'Binyan'), 'unoffered-binyan');
  });
});

function grammar(page: Page) {
  return sectionTitled(page, 'Grammar');
}

// One input of the row of forms, with what the editor says under it.
function form(page: Page, label: string) {
  return grammar(page)
    .locator('.forms-row > *')
    .filter({ has: page.getByLabel(label) });
}
